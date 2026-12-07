-- ============================================================================
-- 0011_pass_grant.sql — make the paid-pass grant idempotent and RETRIABLE.
--
-- Why: settling an order was two steps — flip status to 'paid' (guarded on
-- 'pending'), then call apply_paid_pass. If the grant failed after the flip
-- (timeout, transient error), the retry found status already 'paid' and returned
-- false WITHOUT granting, so the entitlement was lost forever and the payment
-- never activated the plan.
--
-- Fix: `applied_at` records that a pass has been granted. apply_paid_pass checks
-- it first (a second call is a no-op) and stamps it at the end, all inside one
-- transaction — so re-running it any number of times is safe and completes a
-- grant that previously failed part-way. Also carries the T12 period rules
-- (upgrade keeps the running period, renewal extends it), so this file alone is
-- complete.
--
-- Run AFTER 0010 (0010 adds discount_percent + the lapsed-plan debit; this file
-- only touches passes + apply_paid_pass). Safe to paste into the SQL editor;
-- idempotent.
-- ============================================================================

alter table public.passes add column if not exists applied_at timestamptz;

-- Pays the entitlement of a paid pass, exactly once.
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
  -- Only a paid pass carries entitlement; pending/failed/refunded do not.
  if v_pass.status <> 'paid' then return false; end if;
  -- Already granted: idempotent, so a duplicated webhook or a page-load sync is safe.
  if v_pass.applied_at is not null then return true; end if;

  if v_pass.plan = 'topup' then
    update public.profiles
       set topup_actions = coalesce(topup_actions, 0) + 10
     where id = v_pass.user_id;
    update public.passes set applied_at = now() where id = p_pass_id;
    return true;
  end if;

  select plan, credits_reset_at into v_plan, v_reset
    from public.profiles where id = v_pass.user_id for update;

  v_credits := case v_pass.plan when 'plus' then 100 when 'pro' then 300 else 10 end;
  v_active  := coalesce(v_plan, 'free') <> 'free' and v_reset is not null and v_reset > now();

  if v_active and v_plan = v_pass.plan then
    -- Same plan renewed inside the running period: add a month, refill.
    update public.profiles
       set ai_credits = v_credits, ai_shot_credits = -1,
           credits_reset_at = v_reset + interval '1 month'
     where id = v_pass.user_id;
  elsif v_active then
    -- Upgrade: switch tier now, keep the paid period end.
    update public.profiles
       set plan = v_pass.plan, ai_credits = v_credits, ai_shot_credits = -1
     where id = v_pass.user_id;
  else
    -- New subscription, or a renewal after the period lapsed: a fresh month.
    update public.profiles
       set plan = v_pass.plan, ai_credits = v_credits, ai_shot_credits = -1,
           credits_reset_at = now() + interval '1 month'
     where id = v_pass.user_id;
  end if;

  update public.passes set applied_at = now() where id = p_pass_id;
  return true;
end;
$$;

revoke all on function public.apply_paid_pass(uuid) from public, anon, authenticated;
