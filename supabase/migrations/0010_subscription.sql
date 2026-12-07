-- ============================================================================
-- 0010_subscription.sql — a subscription has a period, and it can lapse.
--
-- Fixes found by the T12 audit:
--   1. consume_ai_credit refilled a paid plan's monthly allowance after the
--      period had elapsed, with no payment — paying once meant Plus/Pro forever.
--   2. apply_paid_pass used `now() + 1 month` while the debit used the calendar
--      month, so the period drifted.
--   3. A second purchase of the same active plan only overwrote the balance
--      (the money was lost). Purchasing the same plan in the running period is
--      now refused at checkout; if a pass still lands, it is honoured as a
--      renewal (one more month, allowance refilled) rather than dropped.
--   4. An upgrade threw away the value left on the current plan. The charge is
--      prorated in `createCheckout` (TS); here the switch keeps the paid period.
--
-- Period = [credits_reset_at - 1 month, credits_reset_at]. A paid plan is only
-- effective while credits_reset_at > now(); an elapsed one lapses to Free. The
-- purchased top-up balance (topup_actions) never expires.
-- Safe to paste into the dashboard SQL editor. Idempotent.
-- ============================================================================

-- 1. Per-account discount for the strikethrough price. 0 = no discount. Applied
--    server-side in createCheckout; never read from the client.
alter table public.profiles
  add column if not exists discount_percent integer not null default 0
    check (discount_percent between 0 and 100);

-- 2. Debit one action. A paid plan past its period lapses to Free (no free
--    refill); Free keeps its daily window; top-up actions stay spendable.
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
  cost int := 1;
  free_daily_ai constant int := 3;
  free_daily_read constant int := 3;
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

  -- A paid plan whose period has run out is no longer a paid plan.
  if coalesce(v_plan, 'free') <> 'free' and (v_reset is null or now() >= v_reset) then
    v_plan := 'free';
    update public.profiles set plan = 'free' where id = uid;
  end if;

  -- --- Free: a daily window that refills at 00:00 WIB -----------------------
  if v_plan = 'free' then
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

  -- --- Plus / Pro with a running period: allowance first, then top-up -------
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

-- 3. Applying a paid pass. A top-up adds 10 actions and leaves the plan alone.
--    A subscription covers one month: an active upgrade keeps the running period
--    (the prorated charge is computed in createCheckout), a renewal extends it,
--    a first/renewed-after-lapse purchase opens a fresh month.
create or replace function public.apply_paid_pass(p_pass_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pass    public.passes%rowtype;
  v_credits integer;
  v_plan    text;
  v_reset   timestamptz;
  v_active  boolean;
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

  select plan, credits_reset_at into v_plan, v_reset
    from public.profiles where id = v_pass.user_id for update;

  v_credits := case v_pass.plan when 'plus' then 100 when 'pro' then 300 else 10 end;
  v_active  := coalesce(v_plan, 'free') <> 'free' and v_reset is not null and v_reset > now();

  if v_active and v_plan = v_pass.plan then
    -- Same plan renewed while the period still runs (checkout refuses this, but
    -- a pre-existing pass is honoured): add a month, refill the allowance.
    update public.profiles
       set ai_credits = v_credits,
           ai_shot_credits = -1,
           credits_reset_at = v_reset + interval '1 month'
     where id = v_pass.user_id;
  elsif v_active then
    -- Upgrade: switch tier now, keep the paid period end and start a fresh
    -- allowance for the new plan.
    update public.profiles
       set plan = v_pass.plan,
           ai_credits = v_credits,
           ai_shot_credits = -1
     where id = v_pass.user_id;
  else
    -- New subscription, or a renewal after the period lapsed: a fresh month.
    update public.profiles
       set plan = v_pass.plan,
           ai_credits = v_credits,
           ai_shot_credits = -1,
           credits_reset_at = now() + interval '1 month'
     where id = v_pass.user_id;
  end if;

  return true;
end;
$$;

revoke all on function public.apply_paid_pass(uuid) from public, anon, authenticated;
