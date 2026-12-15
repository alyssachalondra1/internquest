-- Sample data for the demo account (demo@sloe.my.id). Safe to run again: it wipes and
-- rebuilds only that account's jobs, checklists, own group jobs and profile numbers.
-- All people and the "PT Nusantara Data Solusi" offer are made up.
do $$
declare
  uid uuid;
  gid uuid; r record; iid uuid;
begin
  select id into uid from auth.users where email = 'demo@sloe.my.id';
  if uid is null then raise exception 'demo@sloe.my.id does not exist'; end if;

  update public.profiles set
    full_name = 'Nadia Putri', avatar_url = '/momoface2.png',
    plan = 'pro', ai_credits = 300, ai_shot_credits = -1, credits_in_actions = true,
    credits_reset_at = now() + interval '365 days',
    level = 6, xp = 1180, streak_count = 9, last_active_date = current_date,
    daily_ai_used = 0, daily_read_used = 0, daily_save_used = 0,
    interests = 'Supply chain, analisis data, operasional, dan business analyst. Terbuka untuk kerja penuh waktu dan magang di Jakarta atau Bandung.',
    awarded_achievements = '["First Application","7 Day Streak","Interview Star","10 Applications"]'::jsonb,
    last_seen_achievements = array['First Application','7 Day Streak','Interview Star','10 Applications','Offer Getter']
  where id = uid;

  delete from public.checklist_items where user_id = uid;
  delete from public.ai_generations where user_id = uid;
  delete from public.internships where user_id = uid;

  for r in select * from (values
    ('Unilever','Brand Marketing Intern','Jakarta','Magang','applied',12,'Hybrid. Butuh portofolio kampanye dan kemampuan analisis data penjualan.'),
    ('PT Astra International Tbk','Management Trainee','Jakarta','Penuh waktu','screening',5,'Program MT 12 bulan dengan rotasi lintas divisi. Tes psikotes setelah seleksi berkas.'),
    ('Telkom Indonesia','Data Analyst','Bandung','Penuh waktu','test',3,'SQL dan Python wajib. Tes online lewat platform HR.'),
    ('Gojek','Product Analyst Intern','Jakarta','Magang','interview',2,'Interview user hari Jumat pukul 10.00. Siapkan studi kasus funnel.'),
    ('Shopee','Supply Chain Analyst','Jakarta','Penuh waktu','applied',9,'Fokus forecasting permintaan dan optimasi gudang.'),
    ('BCA','Data Engineer Graduate','Jakarta','Penuh waktu','applied',15,'Program pengembangan 6 bulan. Python dan cloud jadi nilai tambah.'),
    ('Tokopedia','UI/UX Research Intern','Jakarta','Magang','todo',1,'Lampirkan 2 studi kasus riset pengguna.'),
    ('Pertamina','Engineering Development Program','Jakarta','Penuh waktu','todo',6,'Lulusan teknik, IPK minimal 3,00.'),
    ('PwC Indonesia','Audit Associate','Jakarta','Penuh waktu','applied',14,'Terbuka untuk lulusan non-akuntansi dengan minat audit.'),
    ('Danone','Supply Chain Graduate Program','Jakarta','Penuh waktu','applied',20,'Program rotasi 18 bulan di pabrik dan kantor pusat.'),
    ('Traveloka','Business Analyst','Jakarta','Penuh waktu','rejected',null,'Belum lolos tahap tes kasus. Catatan: latihan market sizing.'),
    ('Kopi Kenangan','Operations Analyst Intern','Jakarta','Magang','applied',4,'Analisis performa gerai dan stok harian.'),
    ('Bank Mandiri','Officer Development Program','Jakarta','Penuh waktu','screening',8,'ODP batch 2. Siapkan sertifikat TOEFL.'),
    ('PT Nusantara Data Solusi','Junior Data Analyst','Bandung','Kontrak','offer',null,'Tawaran diterima lewat email. Mulai bulan depan.'),
    ('L''Oréal','Supply Chain Intern','Jakarta','Magang','todo',10,'Program magang 6 bulan.'),
    ('Kalbe Farma','Production Planning Staff','Bekasi','Penuh waktu','applied',11,'Penempatan di pabrik Cikarang.')
  ) as v(company, role, loc, wt, st, dl, notes)
  loop
    insert into public.internships (user_id, company_name, role, location, work_type, status, deadline, deadline_type, notes, is_paid, created_at, updated_at, open_date)
    values (uid, r.company, r.role, r.loc, r.wt, r.st,
            case when r.dl is null then null else current_date + r.dl end, 'date', r.notes, true,
            now() - (random() * interval '25 days'), now(), current_date - 14)
    returning id into iid;
    insert into public.checklist_items (internship_id, user_id, label, is_done, position) values
      (iid, uid, 'CV terbaru', r.st <> 'todo', 0),
      (iid, uid, 'Surat lamaran', r.st <> 'todo', 1),
      (iid, uid, 'Portofolio', r.st in ('screening','test','interview','offer'), 2),
      (iid, uid, 'Sertifikat pendukung', r.st in ('interview','offer'), 3);
  end loop;

  insert into public.group_members (group_id, user_id)
    select id, uid from public.study_groups where join_code in ('SLOEMAGANG','SLOEFEB','SLOEFT')
    on conflict do nothing;

  select id into gid from public.study_groups where owner_id = uid and join_code = 'DEMOTI';
  if gid is null then
    insert into public.study_groups (name, join_code, owner_id, created_at)
    values ('Loker Anak TI 2026', 'DEMOTI', uid, now() - interval '12 days') returning id into gid;
    insert into public.group_members (group_id, user_id, joined_at) values (gid, uid, now() - interval '12 days');
  end if;
  if (select count(*) from public.group_internships where group_id = gid) < 6 then
    delete from public.group_internships where group_id = gid;
    insert into public.group_internships (group_id, added_by, company_name, role, location, source_url, open_date, notes, major_tags, company_type, expires_at)
    select gid, uid, gi.company_name, gi.role, gi.location, gi.source_url, gi.open_date, gi.notes, gi.major_tags, gi.company_type, gi.expires_at
      from public.group_internships gi join public.study_groups g on g.id = gi.group_id
     where g.join_code in ('SLOEFT','SLOEMAGANG') and (gi.expires_at is null or gi.expires_at > now() + interval '10 days')
     order by gi.created_at desc limit 8;
  end if;
end $$;
