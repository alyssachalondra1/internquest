-- ============================================================================
-- 0009_ai_actions.sql — the unit becomes the AI Action; the gem economy is gone.
--
-- One AI action now costs ONE action (it used to cost 3 gems), top-up packs sell
-- actions directly, and no activity / streak / level grants actions any more.
--
-- Conversion factor: 3 gems = 1 action, so every stored balance is DIVIDED by 3
-- (integer division = the number of actions that balance could actually buy).
-- Guarded by a flag column, so pasting this file twice cannot divide twice.
-- Safe to paste into the dashboard SQL editor.
-- ============================================================================

-- 1. The top-up balance stops being "gems". It never expires with the month.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'gems')
     and not exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'topup_actions')
  then
    alter table public.profiles rename column gems to topup_actions;
  end if;
end $$;

-- 2. One-time gems -> actions conversion for every existing balance.
alter table public.profiles add column if not exists credits_in_actions boolean not null default false;

update public.profiles
   set ai_credits        = greatest(coalesce(ai_credits, 0), 0) / 3,
       topup_actions     = greatest(coalesce(topup_actions, 0), 0) / 3,
       credits_in_actions = true
 where credits_in_actions = false;

-- 3. A fresh row starts at the Free monthly figure (Free really runs on the
--    daily window; this only matters for an insert with no explicit value).
alter table public.profiles alter column ai_credits set default 10;

-- 4. The old marker only recorded the gems conversion.
alter table public.profiles drop column if exists credits_in_gems;

-- 5. Debit ONE action per AI action. Monthly allowance first, then the top-up
--    balance. Free keeps its daily window; top-up actions stay spendable.
create or replace function public.consume_ai_credit(p_kind text default 'ai')
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  uid uuid := auth.uid();
  v_plan text;
  v_credits int;
  v_shots int;
  v_topup int;
  v_reset timestamptz;
  v_daily_ai int;
  v_daily_read int;
  v_daily_reset timestamptz;
  quota int;
  shot_quota int;
  cost int := 1;                      -- one AI action costs one action
  free_daily_ai constant int := 3;    -- actions per day on Free
  free_daily_read constant int := 3;  -- automatic reads per day on Free
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select plan, ai_credits, ai_shot_credits, credits_reset_at, coalesce(topup_actions, 0),
         coalesce(daily_ai_used, 0), coalesce(daily_read_used, 0), daily_reset_at
    into v_plan, v_credits, v_shots, v_reset, v_topup, v_daily_ai, v_daily_read, v_daily_reset
    from public.profiles where id = uid for update;
  if not found then
    raise exception 'NO_PROFILE';
  end if;

  -- --- Free: a daily window that refills at 00:00 WIB -----------------------
  if coalesce(v_plan, 'free') = 'free' then
    if v_daily_reset is null or now() >= v_daily_reset then
      v_daily_ai := 0;
      v_daily_read := 0;
      v_daily_reset := public.next_wib_midnight(now());
      update public.profiles
        set daily_ai_used = 0, daily_read_used = 0, daily_reset_at = v_daily_reset
        where id = uid;
    end if;

    if p_kind = 'shot' then
      if v_daily_read >= free_daily_read then
        raise exception 'NO_SHOT_CREDITS';
      end if;
      v_daily_read := v_daily_read + 1;
      update public.profiles set daily_read_used = v_daily_read where id = uid;
      return jsonb_build_object(
        'plan', 'free',
        'daily_ai_left', greatest(free_daily_ai - v_daily_ai, 0),
        'daily_read_left', greatest(free_daily_read - v_daily_read, 0),
        'daily_reset_at', v_daily_reset,
        'credits_left', v_topup
      );
    end if;

    if v_daily_ai < free_daily_ai then
      v_daily_ai := v_daily_ai + 1;
      update public.profiles set daily_ai_used = v_daily_ai where id = uid;
      return jsonb_build_object(
        'plan', 'free',
        'daily_ai_left', greatest(free_daily_ai - v_daily_ai, 0),
        'daily_read_left', greatest(free_daily_read - v_daily_read, 0),
        'daily_reset_at', v_daily_reset,
        'credits_left', v_topup
      );
    end if;

    -- Daily actions used up: purchased top-up actions are still spendable.
    if v_topup >= cost then
      v_topup := v_topup - cost;
      update public.profiles set topup_actions = v_topup where id = uid;
      return jsonb_build_object(
        'plan', 'free',
        'daily_ai_left', 0,
        'daily_read_left', greatest(free_daily_read - v_daily_read, 0),
        'daily_reset_at', v_daily_reset,
        'credits_left', v_topup
      );
    end if;

    raise exception 'NO_CREDITS';
  end if;

  -- --- Plus / Pro: monthly allowance of AI actions --------------------------
  if v_reset is null or now() >= v_reset then
    if v_plan = 'pro' then
      quota := 300; shot_quota := -1;
    elsif v_plan = 'plus' then
      quota := 100; shot_quota := -1;
    else
      quota := 10; shot_quota := 5;
    end if;
    v_credits := quota;
    v_shots := shot_quota;
    update public.profiles
      set ai_credits = v_credits,
          ai_shot_credits = v_shots,
          credits_reset_at = date_trunc('month', now()) + interval '1 month'
      where id = uid;
  end if;

  if p_kind = 'shot' and v_shots = 0 then
    raise exception 'NO_SHOT_CREDITS';
  end if;

  if v_credits >= cost then
    v_credits := v_credits - cost;
  elsif v_topup >= cost then
    v_topup := v_topup - cost;
  else
    raise exception 'NO_CREDITS';
  end if;

  if p_kind = 'shot' and v_shots > 0 then
    v_shots := v_shots - 1;
  end if;

  update public.profiles
    set ai_credits = v_credits, ai_shot_credits = v_shots, topup_actions = v_topup
    where id = uid;

  return jsonb_build_object(
    'plan', v_plan,
    'credits_left', v_credits + v_topup,
    'shot_credits_left', v_shots
  );
end;
$function$;

-- 6. Applying a paid pass. A top-up adds 10 AI actions and leaves the plan
--    alone; a subscription sets the plan and its monthly allowance in actions.
create or replace function public.apply_paid_pass(p_pass_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pass   public.passes%rowtype;
  v_credits integer;
begin
  select * into v_pass from public.passes where id = p_pass_id for update;
  if not found then return false; end if;
  if v_pass.status <> 'paid' then return false; end if;

  if v_pass.plan = 'topup' then
    update public.profiles
       set topup_actions = coalesce(topup_actions, 0) + 10
     where id = v_pass.user_id;
    return true;
  end if;

  v_credits := case v_pass.plan when 'plus' then 100 when 'pro' then 300 else 10 end;

  update public.profiles
     set plan            = v_pass.plan,
         ai_credits      = v_credits,
         ai_shot_credits = -1,
         credits_reset_at = now() + interval '1 month'
   where id = v_pass.user_id;

  return true;
end;
$$;

revoke all on function public.apply_paid_pass(uuid) from public, anon, authenticated;
