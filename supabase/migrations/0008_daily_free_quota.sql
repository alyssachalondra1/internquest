-- 0008_daily_free_quota.sql
-- Free accounts move from a monthly allowance to a DAILY one: 3 AI actions and
-- 3 automatic poster reads per day, refilled at 00:00 WIB (UTC+7). Paid plans
-- keep their monthly allowance and unlimited reads. Top-up gems stay spendable
-- on top of the daily limit, so a free user can still buy extra actions.

alter table public.profiles
  add column if not exists daily_ai_used   integer not null default 0,
  add column if not exists daily_read_used integer not null default 0,
  add column if not exists daily_reset_at  timestamptz;

-- Existing accounts start with a clean day; the first action opens the window.
update public.profiles set daily_ai_used = 0, daily_read_used = 0, daily_reset_at = null;

-- The next midnight in Jakarta, expressed as an absolute time.
create or replace function public.next_wib_midnight(p_from timestamptz default now())
returns timestamptz
language sql
immutable
as $$
  select (date_trunc('day', p_from at time zone 'Asia/Jakarta') + interval '1 day') at time zone 'Asia/Jakarta'
$$;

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
  v_gems int;
  v_reset timestamptz;
  v_daily_ai int;
  v_daily_read int;
  v_daily_reset timestamptz;
  quota int;
  shot_quota int;
  cost int := 3;
  free_daily_ai constant int := 3;    -- actions per day on Free
  free_daily_read constant int := 3;  -- automatic reads per day on Free
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select plan, ai_credits, ai_shot_credits, credits_reset_at, coalesce(gems, 0),
         coalesce(daily_ai_used, 0), coalesce(daily_read_used, 0), daily_reset_at
    into v_plan, v_credits, v_shots, v_reset, v_gems, v_daily_ai, v_daily_read, v_daily_reset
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
        'credits_left', v_gems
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
        'credits_left', v_gems
      );
    end if;

    -- Daily actions used up: top-up gems are still spendable.
    if v_gems >= cost then
      v_gems := v_gems - cost;
      update public.profiles set gems = v_gems where id = uid;
      return jsonb_build_object(
        'plan', 'free',
        'daily_ai_left', 0,
        'daily_read_left', greatest(free_daily_read - v_daily_read, 0),
        'daily_reset_at', v_daily_reset,
        'credits_left', v_gems
      );
    end if;

    raise exception 'NO_CREDITS';
  end if;

  -- --- Plus / Pro: unchanged monthly allowance ------------------------------
  if v_reset is null or now() >= v_reset then
    if v_plan = 'pro' then
      quota := 900; shot_quota := -1;
    elsif v_plan = 'plus' then
      quota := 300; shot_quota := -1;
    else
      quota := 30; shot_quota := 5;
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
  elsif v_gems >= cost then
    v_gems := v_gems - cost;
  else
    raise exception 'NO_CREDITS';
  end if;

  if p_kind = 'shot' and v_shots > 0 then
    v_shots := v_shots - 1;
  end if;

  update public.profiles
    set ai_credits = v_credits, ai_shot_credits = v_shots, gems = v_gems
    where id = uid;

  return jsonb_build_object(
    'plan', v_plan,
    'credits_left', v_credits + v_gems,
    'shot_credits_left', v_shots
  );
end;
$function$;
