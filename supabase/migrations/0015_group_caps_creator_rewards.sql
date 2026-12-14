-- 0015_group_caps_creator_rewards.sql
-- (1) Batas grup per paket, diperketat (keputusan pemilik 14 Des 2026):
--       Free : buat 2 grup, gabung 3 grup orang lain, maks 10 anggota per grup miliknya
--       Plus : buat 10 grup, gabung 30 grup, anggota tanpa batas
--       Pro  : semua tanpa batas
--     "Plus/Pro" berarti langganan yang MASIH AKTIF (credits_reset_at > now()), sama
--     dengan group_save_quota(). Sebelumnya group_plan_limits hanya membaca
--     profiles.plan, jadi paket yang sudah habis tetap dapat batas berbayar.
--     Grup milik sendiri tidak dihitung sebagai "gabung". Grup resmi Sloe (pemilik
--     support@sloe.my.id) tidak punya batas anggota.
--     Anggota dan keanggotaan yang sudah ada TIDAK dikeluarkan. Batas hanya berlaku
--     untuk gabung yang baru.
--
-- (2) Program Kreator Grup: pemilik grup yang anggota aktifnya banyak dibayar rupiah.
--     Tingkat (sumber kebenaran: creator_reward_tier_info, src/lib/creator-rewards.ts
--     mencerminkannya):
--       members_50  :  50 anggota aktif -> Rp25.000
--       members_150 : 150 anggota aktif -> Rp75.000  (total)
--       members_500 : 500 anggota aktif -> Rp250.000 (total)
--     Naik tingkat hanya membayar SELISIH untuk grup yang sama.
--     Anggota aktif = bukan pemilik grup, sudah di grup minimal 3 hari, email akunnya
--     terverifikasi, dan sudah mencatat minimal 1 lowongan di tracker pribadinya.
--     Satu akun dihitung di banyak grup, tapi hanya grup yang dibuat 7 hari lalu atau
--     lebih yang bisa mengajukan klaim.
--     Pembayaran MANUAL: admin menyetujui lewat review_creator_reward_claim(), lalu
--     meminta data rekening/e-wallet lewat email support (tidak disimpan di DB), lalu
--     menandai lunas dengan mark_creator_reward_paid().
-- Idempoten: aman dijalankan ulang.

-- ---------------------------------------------------------------------------
-- 0. Helper
-- ---------------------------------------------------------------------------
create or replace function public.sloe_official_owner()
returns uuid
language sql
immutable
as $$ select '46804555-d5d4-4668-b93c-279a97f7474c'::uuid $$;

create or replace function public.paid_plan_active(p_user uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select case
    when p.plan in ('plus', 'pro') and p.credits_reset_at is not null and p.credits_reset_at > now() then p.plan
    else 'free' end
  from public.profiles p where p.id = p_user
$$;

revoke all on function public.paid_plan_active(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Batas grup
-- ---------------------------------------------------------------------------
drop function if exists public.group_plan_limits(uuid);
create function public.group_plan_limits(p_user uuid)
 returns table(create_limit int, join_limit int, member_limit int)
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
declare v_plan text := coalesce(public.paid_plan_active(p_user), 'free');
begin
  if p_user = public.sloe_official_owner() or v_plan = 'pro' then
    return query select -1, -1, -1;          -- -1 = tanpa batas
  elsif v_plan = 'plus' then
    return query select 10, 30, -1;
  else
    return query select 2, 3, 10;
  end if;
end;
$function$;

revoke all on function public.group_plan_limits(uuid) from public, anon, authenticated;

-- Cermin untuk UI: batas dan pemakaian akun yang sedang masuk.
create or replace function public.my_group_limits()
 returns jsonb
 language plpgsql
 stable
 security definer
 set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); l record; v_created int; v_joined int;
begin
  if uid is null then return null; end if;
  select * into l from public.group_plan_limits(uid);
  select count(*) into v_created from study_groups where owner_id = uid;
  select count(*) into v_joined
    from group_members m join study_groups g on g.id = m.group_id
   where m.user_id = uid and g.owner_id <> uid;
  return jsonb_build_object(
    'plan', coalesce(public.paid_plan_active(uid), 'free'),
    'create_limit', l.create_limit, 'created', v_created,
    'join_limit', l.join_limit, 'joined', v_joined,
    'member_limit', l.member_limit
  );
end;
$function$;

revoke all on function public.my_group_limits() from public, anon;
grant execute on function public.my_group_limits() to authenticated;

-- Batas anggota sebuah grup (mengikuti paket pemiliknya). null = tanpa batas.
create or replace function public.group_member_cap(p_group uuid)
 returns int
 language sql
 stable
 security definer
 set search_path to 'public'
as $$
  select nullif(l.member_limit, -1)
    from public.study_groups g, lateral public.group_plan_limits(g.owner_id) l
   where g.id = p_group
$$;

revoke all on function public.group_member_cap(uuid) from public, anon;
grant execute on function public.group_member_cap(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.create_group(p_name text)
 RETURNS study_groups
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g public.study_groups; code text; tries int := 0; uid uuid := auth.uid(); cl int; cnt int;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select count(*) into cnt from study_groups where owner_id = uid;
  select create_limit into cl from public.group_plan_limits(uid);
  if cl >= 0 and cnt >= cl then
    raise exception 'GROUP_CREATE_LIMIT: your plan allows % groups', cl;
  end if;

  loop
    code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      insert into study_groups (name, join_code, owner_id) values (p_name, code, uid) returning * into g;
      exit;
    exception when unique_violation then
      tries := tries + 1;
      if tries > 6 then raise; end if;
    end;
  end loop;
  insert into group_members (group_id, user_id) values (g.id, uid) on conflict do nothing;
  return g;
end;
$function$;

CREATE OR REPLACE FUNCTION public.join_group_by_code(p_code text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare gid uuid; gowner uuid; uid uuid := auth.uid(); jl int; ml int; cnt int; members int; already boolean;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select id, owner_id into gid, gowner from study_groups where join_code = upper(btrim(p_code));
  if gid is null then raise exception 'Group not found'; end if;

  select exists(select 1 from group_members where group_id = gid and user_id = uid) into already;
  if already then
    return gid;   -- sudah anggota: tidak memakai slot baru
  end if;

  -- Batas gabung akun ini (grup milik sendiri tidak dihitung).
  select count(*) into cnt
    from group_members m join study_groups g on g.id = m.group_id
   where m.user_id = uid and g.owner_id <> uid;
  select join_limit into jl from public.group_plan_limits(uid);
  if jl >= 0 and cnt >= jl then
    raise exception 'GROUP_JOIN_LIMIT: your plan allows joining % groups', jl;
  end if;

  -- Batas anggota grup tujuan (ikut paket pemilik grup). Kunci baris grup supaya dua
  -- orang yang bergabung bersamaan tidak sama-sama lolos di slot terakhir.
  perform 1 from study_groups where id = gid for update;
  select member_limit into ml from public.group_plan_limits(gowner);
  if ml >= 0 then
    select count(*) into members from group_members where group_id = gid;
    if members >= ml then
      raise exception 'GROUP_MEMBER_LIMIT: this group allows % members', ml;
    end if;
  end if;

  insert into group_members (group_id, user_id) values (gid, uid) on conflict (group_id, user_id) do nothing;
  return gid;
end;
$function$;

-- ---------------------------------------------------------------------------
-- 2. Program Kreator Grup
-- ---------------------------------------------------------------------------
create or replace function public.creator_reward_tier_info(p_tier text)
returns table (min_members integer, amount_idr integer, rank integer)
language sql
immutable
as $$
  select t.min_members, t.amount_idr, t.rank from (values
    ('members_50',   50,  25000, 1),
    ('members_150', 150,  75000, 2),
    ('members_500', 500, 250000, 3)
  ) as t(code, min_members, amount_idr, rank)
  where t.code = p_tier
$$;

-- Anggota aktif sebuah grup (lihat definisi di kepala file).
create or replace function public.group_active_member_count(p_group uuid)
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select count(*)::int
    from public.group_members m
    join public.study_groups g on g.id = m.group_id
    join auth.users u on u.id = m.user_id
   where m.group_id = p_group
     and m.user_id <> g.owner_id
     and m.joined_at <= now() - interval '3 days'
     and u.email_confirmed_at is not null
     and exists (select 1 from public.internships i where i.user_id = m.user_id)
$$;

revoke all on function public.group_active_member_count(uuid) from public, anon, authenticated;

create table if not exists public.creator_reward_claims (
  id              uuid primary key default gen_random_uuid(),
  group_id        uuid not null references public.study_groups(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  claimed_tier    text not null check (claimed_tier in ('members_50', 'members_150', 'members_500')),
  active_members  integer not null,
  total_members   integer not null,
  amount_idr      integer not null check (amount_idr >= 0),
  status          text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  review_note     text,
  created_at      timestamptz not null default now(),
  reviewed_at     timestamptz,
  paid_at         timestamptz
);

create index if not exists creator_reward_claims_group_idx on public.creator_reward_claims (group_id, created_at desc);
create index if not exists creator_reward_claims_pending_idx on public.creator_reward_claims (created_at) where status = 'pending';
-- Satu klaim menunggu per grup.
create unique index if not exists creator_reward_claims_one_pending
  on public.creator_reward_claims (group_id) where status = 'pending';

alter table public.creator_reward_claims enable row level security;

drop policy if exists "creator_reward_claims select own" on public.creator_reward_claims;
create policy "creator_reward_claims select own" on public.creator_reward_claims
  for select to authenticated using (user_id = (select auth.uid()));

-- Tingkat tertinggi yang sudah disetujui/dibayar untuk sebuah grup.
create or replace function public.creator_reward_best(p_group uuid)
returns table (rank integer, amount_idr integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(max(t.rank), 0)::int, coalesce(max(t.amount_idr), 0)::int
    from public.creator_reward_claims c, lateral public.creator_reward_tier_info(c.claimed_tier) t
   where c.group_id = p_group and c.status in ('approved', 'paid')
$$;

revoke all on function public.creator_reward_best(uuid) from public, anon, authenticated;

-- Status untuk pemilik grup (dipanggil aplikasi).
create or replace function public.creator_reward_status(p_group uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  g public.study_groups;
  v_active int; v_total int; b record; v_pending text;
  v_next text; v_claimable text;
begin
  if uid is null then return null; end if;
  select * into g from public.study_groups where id = p_group;
  if g.id is null or g.owner_id <> uid then return null; end if;

  v_active := public.group_active_member_count(p_group);
  select count(*) into v_total from public.group_members where group_id = p_group and user_id <> g.owner_id;
  select * into b from public.creator_reward_best(p_group);
  select claimed_tier into v_pending from public.creator_reward_claims where group_id = p_group and status = 'pending';

  select t.code into v_claimable from (values ('members_50',1),('members_150',2),('members_500',3)) t(code, r),
         lateral public.creator_reward_tier_info(t.code) i
   where i.min_members <= v_active and t.r > b.rank
   order by t.r desc limit 1;
  select t.code into v_next from (values ('members_50',1),('members_150',2),('members_500',3)) t(code, r),
         lateral public.creator_reward_tier_info(t.code) i
   where i.min_members > v_active
   order by t.r asc limit 1;

  return jsonb_build_object(
    'active_members', v_active,
    'total_members', v_total,
    'member_cap', public.group_member_cap(p_group),
    'paid_rank', b.rank,
    'paid_amount', b.amount_idr,
    'pending_tier', v_pending,
    'claimable_tier', case when v_pending is null then v_claimable else null end,
    'next_tier', v_next,
    'old_enough', g.created_at <= now() - interval '7 days',
    'official', g.owner_id = public.sloe_official_owner()
  );
end;
$$;

revoke all on function public.creator_reward_status(uuid) from public, anon;
grant execute on function public.creator_reward_status(uuid) to authenticated;

create or replace function public.submit_creator_reward_claim(p_group uuid, p_tier text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  g public.study_groups;
  t record; b record;
  v_active int; v_total int; v_id uuid;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into g from public.study_groups where id = p_group for update;
  if g.id is null or g.owner_id <> uid then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if g.owner_id = public.sloe_official_owner() then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if g.created_at > now() - interval '7 days' then return jsonb_build_object('ok', false, 'error', 'too_new'); end if;

  select * into t from public.creator_reward_tier_info(p_tier);
  if t.rank is null then return jsonb_build_object('ok', false, 'error', 'bad_tier'); end if;

  if exists (select 1 from public.creator_reward_claims where group_id = p_group and status = 'pending') then
    return jsonb_build_object('ok', false, 'error', 'pending_exists');
  end if;

  select * into b from public.creator_reward_best(p_group);
  if t.rank <= b.rank then return jsonb_build_object('ok', false, 'error', 'tier_not_higher'); end if;

  v_active := public.group_active_member_count(p_group);
  if v_active < t.min_members then
    return jsonb_build_object('ok', false, 'error', 'not_enough_members', 'active_members', v_active);
  end if;
  select count(*) into v_total from public.group_members where group_id = p_group and user_id <> g.owner_id;

  insert into public.creator_reward_claims (group_id, user_id, claimed_tier, active_members, total_members, amount_idr)
  values (p_group, uid, p_tier, v_active, v_total, t.amount_idr - b.amount_idr)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'amount_idr', t.amount_idr - b.amount_idr);
end;
$$;

revoke all on function public.submit_creator_reward_claim(uuid, text) from public, anon;
grant execute on function public.submit_creator_reward_claim(uuid, text) to authenticated;

-- ADMIN SAJA (SQL Editor / service role):
--   select * from public.creator_reward_review_queue;
--   select public.review_creator_reward_claim('<id>', true);
--   select public.review_creator_reward_claim('<id>', false, 'Banyak anggota akun baru tanpa aktivitas');
--   select public.mark_creator_reward_paid('<id>', 'GoPay 0812xxxx, 20 Des');
create or replace function public.review_creator_reward_claim(p_claim_id uuid, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare c public.creator_reward_claims;
begin
  select * into c from public.creator_reward_claims where id = p_claim_id for update;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if c.status <> 'pending' then return jsonb_build_object('ok', false, 'error', 'already_reviewed'); end if;
  update public.creator_reward_claims
     set status = case when p_approve then 'approved' else 'rejected' end,
         review_note = p_note, reviewed_at = now()
   where id = p_claim_id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.mark_creator_reward_paid(p_claim_id uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare c public.creator_reward_claims;
begin
  select * into c from public.creator_reward_claims where id = p_claim_id for update;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if c.status <> 'approved' then return jsonb_build_object('ok', false, 'error', 'not_approved'); end if;
  update public.creator_reward_claims
     set status = 'paid', paid_at = now(),
         review_note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), review_note)
   where id = p_claim_id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.review_creator_reward_claim(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.mark_creator_reward_paid(uuid, text) from public, anon, authenticated;

create or replace view public.creator_reward_review_queue
with (security_invoker = true) as
select c.id, c.created_at, c.status, c.claimed_tier, c.amount_idr, c.active_members, c.total_members,
       g.name as group_name, g.join_code, u.email as owner_email,
       public.group_active_member_count(c.group_id) as active_members_now,
       (select count(*) from public.group_members m
          join auth.users mu on mu.id = m.user_id
         where m.group_id = c.group_id and mu.created_at >= g.created_at) as members_signed_up_after_group
  from public.creator_reward_claims c
  join public.study_groups g on g.id = c.group_id
  join auth.users u on u.id = c.user_id
 where c.status in ('pending', 'approved')
 order by c.created_at;

revoke all on public.creator_reward_review_queue from public, anon, authenticated;
