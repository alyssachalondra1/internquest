# Implementation Plan — 10 Grup Resmi Sloe + Filter Jurusan/Jenis Perusahaan

Source spec: permintaan user (10 Des 2026) + keputusan final 4 blocker. Aturan mutlak: `AGENTS.md`.
Plan billing lama tetap di `tasks/plan.md` (tidak ditimpa).

## Overview

Dua bagian: (1) **fitur filter** Jurusan + Jenis Perusahaan di halaman detail grup, dengan paginasi
dan batas simpan harian; (2) **seed 10 grup resmi** milik `support@sloe.my.id` (9 grup kerja tetap
non-FK + 1 grup Magang) berisi ≥100 lowongan aktif per grup dari sumber publik Indonesia, lengkap
dengan tag, plus auto-expire & penggantian 1-for-1.

## Architecture Decisions

- **Sumber data (Opsi B, Rp0 / tanpa token OpenRouter).** `src/lib/jobfind.ts` **tidak** dipakai
  untuk seed massal — ia AI live-web search, maks 20 hasil/pencarian, berbayar per token, dan
  non-deterministik. Seed memakai **script penarik lokal** (`scripts/pull-jobs.mjs`) ke endpoint
  publik gratis, verifikasi link hidup (HTTP 200 + bukan halaman "ditutup"), lalu ekspor CSV.
  `jobfind.ts` tetap apa adanya untuk fitur Job Finder di app.
- **Skema (migrasi `0012`)**: `group_internships` + `major_tags text[]`, `company_type text`,
  `expires_at timestamptz`, `is_active boolean`. `expires_at` diisi **trigger**
  (`coalesce(deadline, created_at + 30 days)`) — bukan generated column, karena cast
  `date -> timestamptz` bergantung `TimeZone` (tidak immutable).
- **Soft-delete, bukan hard-delete.** Auto-expire hanya `is_active = false` → tracker pribadi user
  yang sudah menyalin lowongan itu tetap utuh.
- **Kuota simpan harian server-authoritative.** RPC atomik `consume_group_save()` memakai
  `auth.uid()` + `for update` (pola `consume_ai_credit` 0008), reset 00:00 WIB lewat
  `next_wib_midnight()` yang sudah ada. Free 10/hari; Plus/Pro unlimited **selama langganan aktif**
  (`credits_reset_at > now()`). Dibaca lewat `readGroupSaveQuota()` dengan fallback
  "unlimited" bila migrasi belum jalan → fitur dorman, app tidak pernah error (pola T12).
- **Kebijakan sebelum migrasi dijalankan:** semua query/aksi baru defensif (fallback ke bentuk
  lama), jadi kode bisa di-deploy sebelum SQL dijalankan.
- **Batas = hanya jalur grup → tracker pribadi.** Tambah lowongan manual (`createInternship`)
  tidak dibatasi; yang dijaga adalah penyalahgunaan 1.000 lowongan grup sebagai firehose gratis.

## Task List

### Fase 1 — Fitur (dikerjakan sekarang, target `npm run build` hijau)

- [ ] **T1 — Migrasi `0012_group_job_tags.sql`.** Kolom `major_tags` (default `{Semua Jurusan}`),
  `company_type`, `expires_at` + trigger, `is_active`; index GIN `major_tags` + index
  `(group_id, is_active, expires_at)`; `profiles.daily_save_used`; RPC `group_save_quota()` +
  `consume_group_save()`.
  - AC: file migrasi ada, idempotent (`if not exists`), backfill baris lama.
  - Verifikasi: review SQL manual; **dijalankan di Supabase nanti (butuh approval terpisah)**.
- [ ] **T2 — `src/lib/group-tags.ts`.** Satu sumber kebenaran: `ALL_MAJORS`, `ALL_COMPANIES`,
  `COMPANY_TYPE_OPTIONS`, `PAGE_SIZE`, `matchesFilters()`, `majorOptionsOf()`,
  `companyOptionsOf()` + self-check dev-only.
  - AC: logika filter (jurusan cocok langsung **atau** lowongan bertag "Semua Jurusan"; jenis
    perusahaan cocok persis) teruji oleh self-check.
- [ ] **T3 — `src/lib/group-save.ts`.** `readGroupSaveQuota()` + `consumeGroupSave()` +
  pesan limit/upgrade.
  - AC: RPC belum ada → fallback unlimited (tidak memblokir); RPC ada → Free dibatasi 10/hari.
- [ ] **T4 — `src/app/actions/groups.ts`.** `NewGroupInternship` + `addGroupInternship` menerima
  `major_tags`/`company_type` (di-whitelist + di-trim); action baru
  `saveGroupInternshipToMine()` yang memanggil gerbang kuota lalu `createInternship`.
  - AC: bisnis-rejection **dikembalikan**, bukan dilempar (aturan repo).
- [ ] **T5 — `GroupAddModal.tsx`.** Input tag jurusan (koma, default `Semua Jurusan`) + pilih
  jenis perusahaan.
  - AC: job baru bisa di-tag; nilai kosong → default.
- [ ] **T6 — `groups/[id]/page.tsx`.** Query hanya `is_active = true` dan
  `(expires_at is null or expires_at > now())`, dengan fallback ke query lama bila kolom belum ada;
  kirim `saveQuota` ke client.
  - AC: halaman tetap 200 sebelum migrasi dijalankan.
- [ ] **T7 — `GroupDetailClient.tsx`.** Filter bar mobile-friendly ala Sloe (chip Jurusan + chip
  Jenis Perusahaan, real-time DAN), paginasi "Muat lebih banyak" (`PAGE_SIZE` per batch), penghitung
  hasil, empty state, dan tampilan sisa kuota simpan + prompt upgrade.
  - AC: grup Teknik menampilkan Teknik Industri/Elektro/Mesin/Sipil; grup Magang menampilkan jenis
    perusahaan; kombinasi keduanya menyaring benar; 100+ kartu tidak dirender sekaligus.

### Checkpoint Fase 1
- [ ] `npm run build` hijau.
- [ ] `npm run lint` — nol masalah **baru** di file yang diubah.
- [ ] Tunjukkan hasil ke user sebelum lanjut.

### Fase 2 — Seed 10 grup (setelah approval)
- [ ] **T8 — `scripts/pull-jobs.mjs`**: tarik lowongan publik, verifikasi link, klasifikasi ke 10
  grup, tag, ekspor CSV. Laporkan grup yang stok publiknya < 100.
- [ ] **T9 — `scripts/seed-official-groups.mjs`**: resolve `user_id` `support@sloe.my.id`, insert
  10 `study_groups` (idempotent, service role), importer CSV → `group_internships`.
  - **Gerbang wajib:** tampilkan ringkasan jumlah per grup lalu **minta konfirmasi** sebelum tulis.
- [ ] **T10 — Cetak 10 nama grup + join code.**

### Fase 3 — Auto-expire & penggantian 1-for-1 (setelah approval)
- [ ] **T11 — Cron harian** (Vercel Cron / Supabase Edge Function / pg_cron): set `is_active=false`
  untuk yang lewat `deadline` atau umur ≥30 hari **pada 10 grup resmi saja**.
- [ ] **T12 — Isi ulang `N`** lowongan baru per grup agar stok tetap ≥100.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Target 100/grup tak tercapai untuk jurusan niche (FIB, Pertanian) | High | Script melaporkan stok per grup; user memutuskan (turunkan target / perluas kata kunci) |
| Portal publik memblokir/mengubah struktur | Med | Pilih endpoint yang stabil, backoff, cache CSV mentah, jangan hard-code satu sumber |
| Link mati setelah seed | Med | `expires_at` + cron; verifikasi HTTP saat pull; soft-delete |
| Migrasi belum dijalankan tapi kode sudah deploy | Low | Semua query defensif + fallback |
| Grup resmi jadi firehose gratis | Med | Batas 10 simpan/hari untuk Free (RPC) |

## Open Questions
- Stok ≥100 untuk jurusan niche (FIB, Pertanian) bergantung hasil pull nyata — akan dilaporkan.
- Endpoint publik mana yang boleh dipakai (ToS/robots) — akan saya pilih yang paling permisif dan
  laporkan pilihannya sebelum menarik data.
