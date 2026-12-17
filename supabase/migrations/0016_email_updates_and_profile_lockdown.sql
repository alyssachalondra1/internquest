-- 0016: email update consent, and close two privilege holes on profiles.
--
-- 1. Consent for founder check-ins and product updates by email.
--    email_updates: null = not asked yet, true = agreed, false = said no or unsubscribed.
--    email_updates_at: when the user last chose.
--
-- 2. Until now any signed-in user could update every column of their own profile
--    row straight from the browser (RLS "own profile" + table-wide UPDATE grant),
--    including plan, ai_credits, credits_reset_at, xp and discount_percent. Every
--    server path that changes those columns is a SECURITY DEFINER function, so the
--    signed-in role only needs UPDATE on the columns the app edits directly.
--
-- 3. add_xp(p_user, p_amount) ran as definer for any caller, anon included, for any
--    user and any amount. It now only adds XP to the caller, in a bounded amount.
--
-- Idempotent: safe to run again.

alter table public.profiles add column if not exists email_updates boolean;
alter table public.profiles add column if not exists email_updates_at timestamptz;

comment on column public.profiles.email_updates is
  'Consent to founder check-ins and product update emails. null = not asked, true = agreed, false = declined or unsubscribed.';

-- Column-level lockdown. Table-wide grants are revoked, then only the columns the
-- app writes with the user's own session are granted back.
revoke insert, update, delete, truncate, references, trigger on public.profiles from anon;
revoke insert, update, truncate, references, trigger on public.profiles from authenticated;
grant update (
  full_name,
  avatar_url,
  cv_url,
  cv_text,
  interests,
  portfolio_url,
  portfolio_text,
  streak_count,
  last_active_date,
  last_seen_achievements,
  email_updates,
  email_updates_at
) on public.profiles to authenticated;

-- add_xp: same signature so existing callers keep working, but only for oneself.
create or replace function public.add_xp(p_user uuid, p_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  amount int := least(greatest(coalesce(p_amount, 0), 0), 200);
  new_xp int;
begin
  if me is null or p_user is distinct from me then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if amount = 0 then
    return;
  end if;
  update public.profiles set xp = coalesce(xp, 0) + amount
    where id = me returning xp into new_xp;
  -- one level per 200 XP
  update public.profiles set level = greatest(1, (new_xp / 200) + 1)
    where id = me;
end;
$$;

revoke execute on function public.add_xp(uuid, integer) from public, anon;
grant execute on function public.add_xp(uuid, integer) to authenticated;
