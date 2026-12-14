-- 0012_group_job_tags.sql
-- Tag + daur hidup lowongan grup bersama, dan batas harian menyimpan lowongan grup
-- ke tracker pribadi. Pendukung kampanye "10 Grup Resmi Sloe".
--
-- Semua tambahan idempotent dan defensif: kode app yang baru bisa di-deploy sebelum
-- file ini dijalankan (kueri punya fallback; batas harian dorman sampai RPC ada).

-- ---------------------------------------------------------------------------
-- 1. Metadata + status lowongan grup
-- ---------------------------------------------------------------------------
alter table public.group_internships
  add column if not exists major_tags   text[]      not null default '{Semua Jurusan}',
  add column if not exists company_type text,
  add column if not exists expires_at   timestamptz,
  add column if not exists is_active    boolean     not null default true;

-- Filter jurusan memakai operator array (&&/@>), jadi butuh GIN.
create index if not exists group_internships_major_tags_idx
  on public.group_internships using gin (major_tags);

-- Kueri daftar grup: ambil yang aktif & belum kedaluwarsa, terbaru dulu.
create index if not exists group_internships_live_idx
  on public.group_internships (group_id, is_active, expires_at desc);

-- expires_at diturunkan: deadline iklan kalau ada, kalau tidak created_at + 30 hari.
-- Dipakai TRIGGER, bukan generated column: cast date -> timestamptz bergantung pada
-- TimeZone sesi, sehingga ekspresinya tidak immutable dan ditolak Postgres.
-- UPDATE yang menggeser `deadline` me-resync expires_at, supaya memperpanjang tenggat
-- benar-benar memperpanjang masa tayang lowongan.
create or replace function public.set_group_job_expiry()
returns trigger
language plpgsql
as $function$
begin
  if tg_op = 'UPDATE' and new.deadline is distinct from old.deadline then
    new.expires_at := coalesce(new.deadline::timestamptz, new.created_at + interval '30 days');
  elsif new.expires_at is null then
    new.expires_at := coalesce(new.deadline::timestamptz, new.created_at + interval '30 days');
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_group_job_expiry on public.group_internships;
create trigger trg_group_job_expiry
  before insert or update on public.group_internships
  for each row execute function public.set_group_job_expiry();

-- Backfill baris yang sudah ada sebelum kolom ini dibuat.
update public.group_internships
  set expires_at = coalesce(deadline::timestamptz, created_at + interval '30 days')
  where expires_at is null;

-- ---------------------------------------------------------------------------
-- 2. Batas harian menyimpan lowongan grup -> tracker pribadi
--    Free: 10/hari (reset 00:00 WIB). Plus/Pro: tanpa batas selama langganan aktif.
--    Menambah lowongan manual TIDAK dibatasi; yang dijaga hanya jalur ini supaya
--    stok 1.000 lowongan grup resmi tidak jadi firehose gratis.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists daily_save_used integer not null default 0;

-- Cermin untuk UI (tidak mengubah apa pun).
create or replace function public.group_save_quota()
returns jsonb
language sql
security definer
set search_path to 'public'
as $function$
  with me as (
    select
      (plan in ('plus','pro') and credits_reset_at is not null and credits_reset_at > now()) as paid_active,
      case when daily_reset_at is null or now() >= daily_reset_at then 0
           else coalesce(daily_save_used, 0) end as used
    from public.profiles
    where id = auth.uid()
  )
  select jsonb_build_object(
    'unlimited', paid_active,
    'limit',     case when paid_active then null else 10 end,
    'used',      case when paid_active then null else used end,
    'left',      case when paid_active then null else greatest(10 - used, 0) end
  )
  from me;
$function$;

-- Gerbang atomik (pola consume_ai_credit 0008): auth.uid() + row lock, reset 00:00 WIB.
create or replace function public.consume_group_save()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  uid uuid := auth.uid();
  v_plan text;
  v_reset timestamptz;
  v_daily_reset timestamptz;
  v_used int;
  free_daily_saves constant int := 10;
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select plan, credits_reset_at, daily_reset_at, coalesce(daily_save_used, 0)
    into v_plan, v_reset, v_daily_reset, v_used
    from public.profiles where id = uid for update;
  if not found then
    raise exception 'NO_PROFILE';
  end if;

  -- Plus/Pro selama periode berjalan: tanpa batas.
  if v_plan in ('plus','pro') and v_reset is not null and v_reset > now() then
    return jsonb_build_object('unlimited', true, 'left', null);
  end if;

  -- Jendela harian Free.
  if v_daily_reset is null or now() >= v_daily_reset then
    v_used := 0;
    v_daily_reset := public.next_wib_midnight(now());
    update public.profiles
      set daily_save_used = 0, daily_reset_at = v_daily_reset
      where id = uid;
  end if;

  if v_used >= free_daily_saves then
    raise exception 'GROUP_SAVE_LIMIT: your plan allows saving % group jobs a day', free_daily_saves;
  end if;

  v_used := v_used + 1;
  update public.profiles set daily_save_used = v_used where id = uid;

  return jsonb_build_object(
    'unlimited', false,
    'used', v_used,
    'left', greatest(free_daily_saves - v_used, 0),
    'reset_at', v_daily_reset
  );
end;
$function$;
