-- 0014_ugc_campaign.sql
-- Kampanye UGC "Posting soal Sloe, dapat Premium gratis".
-- Pengguna memposting video/foto/thread soal Sloe di TikTok, Instagram, X, Threads
-- atau YouTube, lalu mengklaim hadiah sesuai jumlah views postingannya.
-- Tim Sloe memeriksa postingan, lalu menyetujui lewat review_ugc_claim() (hanya
-- bisa dipanggil dari SQL Editor / service role, tidak dari aplikasi).
--
-- Tingkat hadiah (satu sumber kebenaran di DB; src/lib/ugc.ts mencerminkan ini):
--   views_2k    :   2.000 views  -> Plus  30 hari
--   views_20k   :  20.000 views  -> Plus 180 hari
--   views_100k  : 100.000 views  -> Pro  365 hari
--   views_500k  : 500.000 views  -> Pro  730 hari
-- Klaim berikutnya hanya memberi SELISIH dari tingkat tertinggi yang sudah
-- disetujui ("claim the difference"), jadi naik tingkat tidak dobel hadiah.
-- Idempoten: aman dijalankan ulang.

-- ---------------------------------------------------------------------------
-- 1. Definisi tingkat
-- ---------------------------------------------------------------------------
create or replace function public.ugc_tier_info(p_tier text)
returns table (plan text, days integer, min_views integer, rank integer)
language sql
immutable
as $$
  select t.plan, t.days, t.min_views, t.rank from (values
    ('views_2k',   'plus',  30,   2000, 1),
    ('views_20k',  'plus', 180,  20000, 2),
    ('views_100k', 'pro',  365, 100000, 3),
    ('views_500k', 'pro',  730, 500000, 4)
  ) as t(code, plan, days, min_views, rank)
  where t.code = p_tier
$$;

-- ---------------------------------------------------------------------------
-- 2. Tabel klaim
-- ---------------------------------------------------------------------------
create table if not exists public.ugc_claims (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  platform      text not null check (platform in ('tiktok', 'instagram', 'x', 'threads', 'youtube')),
  post_url      text not null check (length(post_url) between 12 and 500),
  claimed_tier  text not null check (claimed_tier in ('views_2k', 'views_20k', 'views_100k', 'views_500k')),
  views_reported integer check (views_reported is null or views_reported >= 0),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  granted_tier  text check (granted_tier is null or granted_tier in ('views_2k', 'views_20k', 'views_100k', 'views_500k')),
  granted_days  integer,
  review_note   text,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz
);

-- Satu postingan hanya bisa diklaim sekali, oleh siapa pun.
create unique index if not exists ugc_claims_post_url_uniq on public.ugc_claims (lower(post_url));
create index if not exists ugc_claims_user_idx on public.ugc_claims (user_id, created_at desc);
create index if not exists ugc_claims_pending_idx on public.ugc_claims (created_at) where status = 'pending';

alter table public.ugc_claims enable row level security;

-- Pengguna hanya bisa MEMBACA klaim miliknya. Tulis hanya lewat RPC di bawah.
drop policy if exists "ugc_claims select own" on public.ugc_claims;
create policy "ugc_claims select own" on public.ugc_claims
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Ajukan klaim (dipanggil aplikasi; pengguna diambil dari auth.uid())
-- ---------------------------------------------------------------------------
create or replace function public.submit_ugc_claim(
  p_platform text,
  p_post_url text,
  p_tier text,
  p_views integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_url text := btrim(coalesce(p_post_url, ''));
  v_platform text := lower(btrim(coalesce(p_platform, '')));
  v_rank integer;
  v_best integer;
  v_today integer;
  v_id uuid;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_logged_in');
  end if;
  if v_platform not in ('tiktok', 'instagram', 'x', 'threads', 'youtube') then
    return jsonb_build_object('ok', false, 'error', 'bad_platform');
  end if;
  if v_url !~* '^https://([a-z0-9-]+\.)*(tiktok\.com|instagram\.com|x\.com|twitter\.com|threads\.net|threads\.com|youtube\.com|youtu\.be)/'
     or length(v_url) > 500 then
    return jsonb_build_object('ok', false, 'error', 'bad_url');
  end if;

  select rank into v_rank from public.ugc_tier_info(p_tier);
  if v_rank is null then
    return jsonb_build_object('ok', false, 'error', 'bad_tier');
  end if;

  -- Satu klaim menunggu per akun, supaya antrean tidak dibanjiri.
  if exists (select 1 from public.ugc_claims where user_id = uid and status = 'pending') then
    return jsonb_build_object('ok', false, 'error', 'pending_exists');
  end if;

  -- Maksimal 3 pengajuan per hari (WIB).
  select count(*) into v_today from public.ugc_claims
   where user_id = uid
     and created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  if v_today >= 3 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;

  -- Harus lebih tinggi dari tingkat yang sudah pernah disetujui.
  select max(t.rank) into v_best
    from public.ugc_claims c, lateral public.ugc_tier_info(c.granted_tier) t
   where c.user_id = uid and c.status = 'approved';
  if v_best is not null and v_rank <= v_best then
    return jsonb_build_object('ok', false, 'error', 'tier_not_higher');
  end if;

  begin
    insert into public.ugc_claims (user_id, platform, post_url, claimed_tier, views_reported)
    values (uid, v_platform, v_url, p_tier, case when p_views is null or p_views < 0 then null else least(p_views, 2000000000) end)
    returning id into v_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicate_url');
  end;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.submit_ugc_claim(text, text, text, integer) from public, anon;
grant execute on function public.submit_ugc_claim(text, text, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Tinjau klaim (ADMIN SAJA: SQL Editor / service role)
--    select public.review_ugc_claim('<claim id>', true);                 -- setujui tingkat yang diklaim
--    select public.review_ugc_claim('<claim id>', true, 'views_2k');     -- setujui tingkat lain
--    select public.review_ugc_claim('<claim id>', false, null, 'Views belum 2.000');
-- ---------------------------------------------------------------------------
create or replace function public.review_ugc_claim(
  p_claim_id uuid,
  p_approve boolean,
  p_tier text default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.ugc_claims%rowtype;
  v_tier text;
  v_new record;
  v_prev_days integer;
  v_days integer;
  v_plan text;
  v_reset timestamptz;
  v_active boolean;
  v_target_plan text;
  v_until timestamptz;
begin
  select * into v_claim from public.ugc_claims where id = p_claim_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_claim.status <> 'pending' then
    -- Idempoten: klaim yang sudah ditinjau tidak bisa memberi hadiah dua kali.
    return jsonb_build_object('ok', false, 'error', 'already_reviewed', 'status', v_claim.status);
  end if;

  if not p_approve then
    update public.ugc_claims
       set status = 'rejected', review_note = p_note, reviewed_at = now()
     where id = p_claim_id;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  v_tier := coalesce(p_tier, v_claim.claimed_tier);
  select * into v_new from public.ugc_tier_info(v_tier);
  if v_new.rank is null then
    return jsonb_build_object('ok', false, 'error', 'bad_tier');
  end if;

  -- Selisih dari tingkat tertinggi yang sudah pernah diberikan.
  select coalesce(max(t.days), 0) into v_prev_days
    from public.ugc_claims c, lateral public.ugc_tier_info(c.granted_tier) t
   where c.user_id = v_claim.user_id and c.status = 'approved';
  v_days := v_new.days - v_prev_days;
  if v_days <= 0 then
    update public.ugc_claims
       set status = 'rejected', review_note = coalesce(p_note, 'Tingkat ini sudah pernah diberikan'), reviewed_at = now()
     where id = p_claim_id;
    return jsonb_build_object('ok', false, 'error', 'tier_not_higher');
  end if;

  select plan, credits_reset_at into v_plan, v_reset
    from public.profiles where id = v_claim.user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_profile');
  end if;

  v_active := coalesce(v_plan, 'free') <> 'free' and v_reset is not null and v_reset > now();
  -- Tidak pernah menurunkan paket yang sedang aktif (Pro tetap Pro).
  v_target_plan := case when v_active and v_plan = 'pro' then 'pro' else v_new.plan end;
  v_until := (case when v_active then v_reset else now() end) + make_interval(days => v_days);

  update public.profiles
     set plan = v_target_plan,
         ai_credits = greatest(coalesce(ai_credits, 0), case v_target_plan when 'pro' then 300 else 100 end),
         ai_shot_credits = -1,
         credits_reset_at = v_until
   where id = v_claim.user_id;

  update public.ugc_claims
     set status = 'approved', granted_tier = v_tier, granted_days = v_days,
         review_note = p_note, reviewed_at = now()
   where id = p_claim_id;

  return jsonb_build_object('ok', true, 'status', 'approved', 'plan', v_target_plan, 'days', v_days, 'until', v_until);
end;
$$;

revoke all on function public.review_ugc_claim(uuid, boolean, text, text) from public, anon, authenticated;

-- Antrean untuk ditinjau (dibaca admin di SQL Editor):
--   select * from public.ugc_review_queue;
create or replace view public.ugc_review_queue
with (security_invoker = true) as
  select c.id, c.created_at, p.email, c.platform, c.post_url, c.claimed_tier, c.views_reported
    from public.ugc_claims c
    join public.profiles p on p.id = c.user_id
   where c.status = 'pending'
   order by c.created_at;

revoke all on public.ugc_review_queue from public, anon, authenticated;
