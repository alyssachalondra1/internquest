-- ============================================================================
-- 0013_growth.sql — what the launch campaign needs from the database.
--
--   1. public_user_count(): the landing page shows how many accounts exist
--      without reading profiles through the service-role key. Returns one
--      number and nothing else.
--   2. Signup attribution: which link brought an account in (utm_* from the
--      /tt, /ig, /yt, /th, /x redirects and KOL links). Written once, by the
--      account itself, through set_signup_attribution().
--   3. Promo codes: KOL, ambassador and trial codes that switch an account to
--      Plus or Pro for a fixed number of days, without a payment. Created by the
--      owner in the SQL editor or through scripts/migrate.mjs, redeemed through
--      redeem_promo_code(). One promo code per account, for life.
--
-- Every function takes the user from auth.uid(), never from an argument
-- (AGENTS.md §3.7). Safe to run more than once.
-- ============================================================================

-- 1. Public account count ----------------------------------------------------
create or replace function public.public_user_count()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::bigint from public.profiles;
$$;

revoke all on function public.public_user_count() from public;
grant execute on function public.public_user_count() to anon, authenticated;

-- 2. Signup attribution ------------------------------------------------------
alter table public.profiles add column if not exists utm_source   text;
alter table public.profiles add column if not exists utm_medium   text;
alter table public.profiles add column if not exists utm_campaign text;
alter table public.profiles add column if not exists utm_content  text;
alter table public.profiles add column if not exists attributed_at timestamptz;

create or replace function public.set_signup_attribution(
  p_source text,
  p_medium text default null,
  p_campaign text default null,
  p_content text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  clean_source text := nullif(left(lower(btrim(coalesce(p_source, ''))), 64), '');
begin
  if uid is null or clean_source is null then
    return false;
  end if;
  -- First touch wins: an account is attributed once and never overwritten.
  update public.profiles
     set utm_source    = clean_source,
         utm_medium    = nullif(left(lower(btrim(coalesce(p_medium, ''))), 64), ''),
         utm_campaign  = nullif(left(lower(btrim(coalesce(p_campaign, ''))), 64), ''),
         utm_content   = nullif(left(lower(btrim(coalesce(p_content, ''))), 64), ''),
         attributed_at = now()
   where id = uid
     and attributed_at is null;
  return found;
end;
$$;

revoke all on function public.set_signup_attribution(text, text, text, text) from public, anon;
grant execute on function public.set_signup_attribution(text, text, text, text) to authenticated;

-- 3. Promo codes ---------------------------------------------------------------
create table if not exists public.promo_codes (
  code             text primary key check (code = upper(code) and length(code) between 3 and 32),
  plan             text not null check (plan in ('plus', 'pro')),
  days             integer not null check (days between 1 and 366),
  max_redemptions  integer not null default 1 check (max_redemptions >= 1),
  redeemed_count   integer not null default 0,
  expires_at       timestamptz,
  active           boolean not null default true,
  note             text,
  created_at       timestamptz not null default now()
);

create table if not exists public.promo_redemptions (
  code        text not null references public.promo_codes(code) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);

-- One promo code per account, for life: stops stacking codes from several KOLs.
create unique index if not exists promo_redemptions_one_per_user on public.promo_redemptions(user_id);

-- No policies on purpose: clients never read or write these tables directly.
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;

create or replace function public.redeem_promo_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_code public.promo_codes%rowtype;
  v_plan text;
  v_reset timestamptz;
  v_credits integer;
  v_until timestamptz;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_logged_in');
  end if;

  select * into v_code from public.promo_codes
   where code = upper(btrim(coalesce(p_code, '')))
   for update;
  if not found or not v_code.active or (v_code.expires_at is not null and v_code.expires_at <= now()) then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if v_code.redeemed_count >= v_code.max_redemptions then
    return jsonb_build_object('ok', false, 'error', 'used_up');
  end if;
  if exists (select 1 from public.promo_redemptions where user_id = uid) then
    return jsonb_build_object('ok', false, 'error', 'already_redeemed');
  end if;

  select plan, credits_reset_at into v_plan, v_reset
    from public.profiles where id = uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_profile');
  end if;
  -- A running paid plan is not overwritten: the code would shorten or downgrade it.
  if coalesce(v_plan, 'free') <> 'free' and v_reset is not null and v_reset > now() then
    return jsonb_build_object('ok', false, 'error', 'already_paid');
  end if;

  v_credits := case v_code.plan when 'pro' then 300 else 100 end;
  v_until := now() + make_interval(days => v_code.days);

  update public.profiles
     set plan = v_code.plan,
         ai_credits = v_credits,
         ai_shot_credits = -1,
         credits_reset_at = v_until
   where id = uid;

  insert into public.promo_redemptions (code, user_id) values (v_code.code, uid);
  update public.promo_codes set redeemed_count = redeemed_count + 1 where code = v_code.code;

  return jsonb_build_object('ok', true, 'plan', v_code.plan, 'until', v_until, 'credits', v_credits);
end;
$$;

revoke all on function public.redeem_promo_code(text) from public, anon;
grant execute on function public.redeem_promo_code(text) to authenticated;

-- Example (run by the owner, not by the app):
--   insert into public.promo_codes (code, plan, days, max_redemptions, expires_at, note)
--   values ('BAGUS30', 'plus', 30, 20, now() + interval '60 days', 'KOL @bagus.aldiawan');
