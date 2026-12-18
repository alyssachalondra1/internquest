# TODO — Billing & AI (Sloe)

Urutan dikunci. Jangan acak. AGENTS.md = mutlak; plan-before-building + approval sebelum menyentuh kode.

## T1 — Migrasi skema (SELESAI)
- [x] `supabase/migrations/0001_init.sql` dibuat (Jalur A, ekspor produksi).
- [x] Verifikasi kecocokan dengan `src/app/actions/*` + `src/app/api/*`.
- [x] Buat `tasks/plan.md` + `tasks/todo.md`.
- [x] Hapus `supabase_schema.sql` (0 byte).

### T1 follow-ups (SELESAI)
- [x] **T1-F1** `ai_generations` diselaraskan ke kode (`answer_type/tone/length/content`); `saveGeneration` kini cek error + throw (tak gagal senyap).
- [x] **T1-F2** `CREATE TRIGGER handle_new_user` ditambahkan ke `0001_init.sql`.
- [x] **T1-F3** Storage bucket `posters/cvs/avatars` + RLS ditambahkan ke `0001_init.sql`.

### Checkpoint T1
- [ ] `db diff` bersih / `db reset` sukses. (belum dijalankan — CLI/Docker tak tersedia)
- [x] `npm run build` hijau.

## Task terpisah (setelah T1)
- [ ] **Hardening `add_xp`**: ganti argumen `p_user` dari client → `auth.uid()` di SQL; sesuaikan `src/app/actions/gamification.ts`.

## T2 — Kuota AI server-side (SELESAI)
- [x] Kolom `profiles.plan/ai_credits/credits_reset_at/ai_shot_credits` (`supabase/migrations/0002_ai_quota.sql`).
- [x] RPC atomik `consume_ai_credit(p_kind)` pakai `auth.uid()` (lock baris + reset bulanan).
- [x] Gate di `extract`, `cv-extract`, `generate`, `match` via helper `src/lib/quota.ts`; potong **setelah** sukses.
- [x] Kuota habis → 402 + pesan upgrade (Free: 10 aksi, 5 screenshot).
- [x] `/api/generate` kini pakai aksi AI (biaya 3 gems lama dihapus) — bagian dari T3.

## T3 — Pangkas ekonomi gratis (SELESAI)
- [x] welcome 20→5 gems, harian +5→+1, achievement 25→0 (`gamification.ts`).
- [x] Hapus biaya 3 gems di `/api/generate` (diganti aksi AI) — done di T2.

## T4 — OpenRouter (SELESAI; runtime uji manual)
- [x] `src/lib/ai.ts` → OpenRouter `/chat/completions` (teks + vision base64), retry + fallback chain.
- [x] Tier routing: Free=`deepseek-v4.1-flash-1017`(vision)/`deepseek-v4-flash-0731`(teks); Plus/Pro=`gemini-3.1-flash-lite`.
- [x] Resize gambar client-side ≤768px (`compressImage` di AddInternshipModal & GroupAddModal).
- [x] Log token + estimasi biaya Rupiah ke tabel `ai_usage` (`supabase/migrations/0003_ai_usage.sql`, helper `src/lib/usage.ts`).
- [x] **Uji nyata** panggilan AI di produksi dengan OpenRouter (key standar); biaya tercatat di `ai_usage` (~Rp6,7–44,6/aksi).

## T5 — Batas grup + kunci Portfolio (SELESAI)
- [x] `create_group`: free 2 / plus 10 / pro unlimited (`0004_group_limits.sql`).
- [x] `join_group_by_code`: free 10 / plus 30 / pro unlimited; keluar grup membebaskan slot; sudah anggota tak memakai slot.
- [x] **Portfolio dikunci untuk Free**: UI Profile tampil terkunci + ajakan upgrade; server `savePortfolio` menolak bila paket Free. Upload CV tetap gratis.

## T6 — Billing Midtrans
- [x] Tabel `passes` + `/api/midtrans/webhook` (verifikasi signature) + halaman harga (0005, P5).
- [x] 0005 dijalankan di produksi (user, 22 Nov).
- [ ] Env Vercel: `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION`, `NEXT_PUBLIC_APP_URL` + notification URL Midtrans. (`SUPABASE_SERVICE_ROLE_KEY` sudah ada.)
- [x] Katalog **top-up 10 aksi AI / Rp10.000** (`0006_gems.sql` + `PlanId` topup + kartu di `/pricing`).
- [x] `enabled_payments` = qris/gopay/shopeepay (VA & kartu disembunyikan).
- [x] `0006_gems.sql` dijalankan di produksi (user, 22 Nov) — 3 gems/aksi, top-up 30 gems, gems lama dipangkas ke 30.
- [x] Jalur internasional: **Paddle** (bukan Lemon Squeezy — LS tutup 31 Mar 2027). Harga USD dikunci: Plus $4.99 / Pro $9.99 / top-up $2.99.
- [x] Paddle: 3 produk + client token + webhook secret sudah diisi di Vercel (user, 22 Nov). Kunci live terverifikasi ada di bundle produksi (3 Price ID `pri_…`, token `live_…`, env `production`).
- [x] Paddle Retain: `pwCustomer` dikirim hanya bila `profiles.paddle_customer_id` sudah terisi (migrasi `0007_paddle_customer.sql` — **belum dijalankan**).
- [x] Allowlist IP webhook Paddle: diambil dari `api.paddle.com/ips`, cache 1 jam, bukan hard-code.
- [ ] **Wajib:** jalankan `0007_paddle_customer.sql` di Supabase.
- [ ] Kirim satu notifikasi uji dari dashboard Paddle dan pastikan balasannya 200 (dari IP Paddle; dari IP lain route sengaja menjawab 403).

### T6-F — 401 webhook & 30 Gems (6 Des 2026)
- [x] **T6-F1** Webhook balas 401 → top-up 30 Gems tak masuk. Akar: `src/lib/midtrans.ts` membaca `MIDTRANS_SERVER_KEY` **tanpa `.trim()`**; satu-satunya jalur 401 di route = `!verifySignature(...)`. Diperbaiki: `RAW_KEY.trim()` + flag non-rahasia `whitespace` di `keyFingerprint()`. Commit `c9bc5ac`, di-push ke `main` + `ai-development`, tayang di sloe.my.id.
- [x] **T6-F1 bukti live** `GET /api/midtrans/webhook` → `{"count":1,"prefixes":["Mid-"],"lengths":[35],"production":true,"whitespace":false}`. POST signature palsu → 401 `bad signature`; body cacat → 400.
- [ ] **T6-F2 (koreksi temuan)** `whitespace:false` → key produksi yang tayang **bersih**; 401 lama **bukan** karena spasi tersembunyi. Kemungkinan: env key berbeda/keliru saat pembayaran (sandbox/typo), lalu diperbaiki. Uji putus: kirim ulang notifikasi Midtrans (Opsi A) untuk order top-up yang sudah dibayar → harus 200 & +30 Gems; kalau masih 401, nilai key produksi salah → ganti key.
- [ ] **T6-F3** `apply_paid_pass` cabang `topup` tidak idempoten sendiri (selalu +30). Aman hari ini karena webhook menutup lewat cek `status='paid'`, tetapi flip-status dan grant tidak atomik: grant gagal setelah flip → retry di-swallow `already`. Perbaikan terpisah, bukan bagian fix ini.

## T7 — UI
- [x] Meter kuota: saldo "AI Gems" tampil di topbar, dashboard, profil, achievements, dan meter `/pricing`.
- [x] CTA "See plans" saat 402 `needUpgrade` — `UpgradeNotice` dipakai di Groups + gate portfolio.
- [x] CTA "See plans" saat 402 `needUpgrade`: Groups, portfolio, dan hasil Asisten AI.
- [x] Halaman harga 3 kolom; gate portfolio Free (T5).

## T9 — Perbaikan & pembersihan (22 Nov 2026)
- [ ] **A1/A2** Bug buat grup: `createGroup`/`joinGroup` lempar `Error` → di produksi Next mask jadi "Server Components render". Ubah ke hasil bertipe + pesan limit yang jelas + CTA upgrade.
- [ ] **C1** `0007_gems_cap.sql`: reset gems user lama ke 30 (`where gems > 30`).
- [ ] Verifikasi ulang: batas gratis (10 aksi, 5 screenshot, 2 grup/10 join) konsisten di server + UI.


## T8 — UI/UX Polish (unslop) + Dark Mode
Arah desain: "meja belajar" (kertas, sticky note, pena koreksi) · karakter hangat/rapi/jenaka · aksen biru brand · detail khas = sticky note kuning.
Yang dilindungi: tata letak & palet sidebar, isi kartu daftar lowongan (hanya teksnya berubah).

### P0 — Penyeragaman istilah (SELESAI)
- [x] Semua teks UI "Internship" → "Job / Role / Opportunity"; nav jadi "Jobs"; judul level "Applicant, Level X".
- [x] Meta title/description, Terms §7, Privacy diselaraskan. URL `/internships`, tabel, tipe, dan nama komponen tetap.

### P1 — Emoji → ikon vektor (SELESAI)
- [x] ~30 emoji (🏅 ✨ 🦥 👋 ✉️ 🎉 💌 💜 🔒 ✕ ★) diganti ikon SVG set yang sama; 7 glyph baru ditambah (mail, lock, close, sun, moon).
- [x] Rating bintang testimoni jadi ikon isi/garis, bukan karakter teks.

### P2 — Token warna + Dark Mode (SELESAI)
- [x] Satu lapisan token tema; dark mode mengikuti OS (`prefers-color-scheme`) + toggle manual di topbar & Settings (System/Light/Dark, tersimpan).
- [x] Skrip anti-kedip sebelum paint; tema gelap diverifikasi lewat render nyata (landing & login, desktop & mobile, tanpa error konsol).

### P3a — Sistem maskot tunggal (FONDASI, SELESAI)
- [x] Registry aset: satu peta untuk `mascot-*.png`, `momoface1–6`, `welcomee.png`, `signature-pose.json`, `momo.png.png`.
- [x] Kotak konten terukur per file (cropdetect) → slot mengikuti gambar, bukan kanvas transparan.
- [x] Satu komponen renderer: `contain`/`cover`, alignment, ukuran eksplisit, preload, crossfade (tanpa jeda kosong).
- [x] `Momo`, `HeroMascot`, `MomoFace`, poster Lottie diarahkan ke renderer yang sama; SVG inline generik dibuang.
- [x] Login: keempat slide dipreload, garis kosong 0 dari 40 sampel saat rotasi.
- [ ] Sapu semua titik pakai: ukuran & crop per konteks dinaikkan bertahap di M1 (landing), M2 (login), M3 (achievements/profile).

### P3b — Landing page (unslop penuh) — SELESAI
- [x] 8 kartu gradient-tile dibuang → 4 kelompok fitur (hairline, tanpa kartu) + 1 hero momen.
- [x] Gradient text judul & badge ungu dihapus; latar pucat `#F4F7FE` → kertas hangat `#F7F4EE` (kartu `#FDFBF7`); aksen tunggal biru `#2F6BFF`.
- [x] Hero: split asimetris (teks kiri) + pratinjau produk "desk" (kartu lowongan + status, mono) + sticky note kuning miring berisi satu angka.
- [x] Copy ditulis ulang: "quest" 0×, tanda seru 0×, label uppercase-tracking dihapus; testimoni asli dipertahankan.
- [x] Maskot hero lewat sistem tunggal (`Mascot`), ukuran/crop dari registry; kartu pratinjau & note diproporsikan.
- [x] Dark mode landing punya ramp kertas-gelap sendiri (bukan `--canvas`), kontras teks kecil dinaikkan.
- [x] Verifikasi: `npm run build` hijau; render 1440/390 light+dark, 0 overflow horizontal, 0 teks "Internship".

### P3b2 — Lavender pastel + elemen referensi Aeline (SELESAI)
- [x] Light mode jadi lavender pastel (`#F5F1FE`), token global ikut (`#F5F2FC`); dark mode jadi plum gelap.
- [x] Font: Plus Jakarta Sans → Bricolage Grotesque (display) + Instrument Sans (UI).
- [x] Default tema = light lavender (bukan dark), masih bisa switch System/Light/Dark.
- [x] Landing: 8 kartu pelangi → 3 fitur + strip 3 langkah; copy "quest"/tanda seru dibersihkan.
- [x] Hero: scene peach + pratinjau produk + sticky note; rating proof row (angka asli dari testimoni).
- [x] Stats strip 3 angka jujur (10 aksi AI, 2 grup, 3 langkah) — pola stat row dari referensi.
- [x] Halaman `/pricing` 3 kolom (Free/Plus/Pro) + FAQ; tombol "See plans" di CTA band.
- [x] Dashboard: header "This week" (bukan gradient quest), "Intern Hunter" → "Applicant".
- [x] Verifikasi: build hijau (27 route), render 1440/390 light+dark, 0 overflow, 0 error konsol.

### P3b3 — Hero berpanel + stat cards ala referensi Aeline (SELESAI)
- [x] Hero dibungkus satu panel gradient ungu bersudut bulat + margin; nav di dalam panel.
- [x] Headline/subhead/CTA di-center, satu kolom; ikon pin inline di dalam kalimat.
- [x] Dua kartu mini melayang (Checklist kiri, CV match kanan) mengapit pratinjau; disembunyikan di mobile.
- [x] Stats strip teks → 3 kartu: ungu gradient / putih berisi kutipan review asli / lavender tint, dengan pill.
- [x] Dark mode: panel diberi border tipis + mini card punya permukaan sendiri supaya tidak menyatu.
- [x] Verifikasi: build hijau, render 1440/390 light+dark, 0 overflow, 0 error konsol.

### P3b4 — Revisi 5 poin dari screenshot (SELESAI)
- [x] Landing + pricing jadi satu dunia ungu gelap tetap: kertas `#130E1E`, panel `#2F2154→#2A1E4A`. Tidak lagi lavender terang.
- [x] Pricing: kartu maskot dihapus (`welcomee.png` langsung di atas latar), proporsional & sejajar; kartu plan tinggi seragam.
- [x] Section "Get in touch" dihapus total beserta import `ContactForm`; footer & nav bersih.
- [x] Maskot tanpa kartu di landing (div `.iq-lp__scene` dihapus); kartu melayang mengapit, pratinjau dapat ruang lebih.
- [x] Semua kartu kuning diganti: sticky note `#FEE362` → chip kaca violet di landing, chip putih di CTA band. Nol elemen kuning tersisa (diverifikasi via computed style).
- [x] Tombol: satu radius/tinggi (48px, sm 40px), primary gradient violet, ghost punya permukaan; tombol band tidak lagi transparan.
- [x] Kontras naik: `--lp-ink-2` .82, `--lp-ink-3` .64, byline review .74, footer .66.
- [x] Verifikasi: build hijau, render 1440/390 light+dark, 0 overflow horizontal, 0 error konsol, 0 "Internship", 0 kartu kuning.

### P3c — Login (SELESAI)
- [x] Hero: satu panel ungu gelap dengan `welcomee.png` besar (520px, proporsional), wordmark solid putih.
- [x] Rotasi 4 slide + dots dihapus; satu tagline tetap. Preload gambar sebelum dipakai.
- [x] Satu maskot mengintip (`momoface4`, mood sleepy) di belakang kartu form; `z-index` diperbaiki.
- [x] Kontras teks di panel putih dinaikkan; wordmark gradasi biru→pink diganti solid.
- [x] Verifikasi: build hijau, render 1440/390 light+dark, 0 overflow, 0 error konsol.

### P4 — Achievements & Profile (SELESAI, belum diverifikasi visual)
- [x] Badge: 6 warna acak → satu ramp aksen; ✨ dihapus; sparkle dekorasi dimatikan.
- [x] Maskot achievements dibesarkan (96 → 128, mood love); avatar profil tidak lagi menempel keluar kartu.
- [x] Profil: dua sistem maskot → satu (`Momo`); callout pink → callout aksen; "!" dihapus; copy Indonesia → Inggris.
- [x] Baris angka pakai mono.
- [ ] **Belum dicek visual** — halaman ini butuh login; baru terbukti lewat build.

### P5 — Harga & Midtrans (SELESAI scaffolding)
- [x] `/pricing`: meter kuota AI (`readQuota` + `planCredits`) muncul saat login.
- [x] Migrasi `0005_passes.sql`: tabel `passes`, RLS (tanpa policy insert), fungsi `apply_paid_pass` idempoten.
- [x] `src/lib/midtrans.ts`: Snap client, `isConfigured()`, verifikasi signature SHA-512, deteksi status.
- [x] `src/app/actions/payments.ts`: `createCheckout` — buat order lalu Snap; gagal rapi tanpa key.
- [x] `src/app/api/midtrans/webhook/route.ts`: verifikasi signature → tandai `paid` → `apply_paid_pass`.
- [x] `UpgradeButton` client component; tombol Plus/Pro hanya aktif kalau key ada.
- [x] `docs/payments/midtrans-setup.md`: env var + langkah migrasi.
- [ ] Belum diuji end-to-end — butuh sandbox key + migrasi dijalankan.

### P6 — QA — SELESAI (login sebagai akun Pro)
- [x] Verifikasi produksi: build hijau (19 route), `/` `/login` `/pricing` `/terms` `/privacy` semua 200.
- [x] Sapuan istilah: ditemukan 1 sisa "internship" di copy `match.note` landing → diganti "role"; render ulang 0 kemunculan.
- [x] Bubble avatar profil: margin negatif `-62px` sudah di-override jadi 0 (baris 1748) — kartu tidak lagi tergeser.
- [x] Cek visual 7 halaman app (dashboard, jobs, calendar, groups, settings, achievements, profile) light + dark + mobile 390. Semua 200, 0 overflow, 0 emoji, 0 "Internship" di teks.
- [x] Bug kontras dark mode: tombol di kartu deadline kuning memakai `var(--ink)` (terang) di atas tombol putih → tak terbaca. Dipaku `#243043`.
- [x] Chip dark mode: label dinaikkan ke ujung terang tiap ramp (biru/pink/kuning/hijau/merah).
- [x] Achievements: chip "1/8 badges" kuning → biru aksen; opacity badge terkunci 0.45 → 0.78; "Lv." → "Lv" diseragamkan.
- [ ] Temuan terbuka: `signature-pose.json` 9 MB (Lottie hero) — lambat di jaringan nyata; logo perusahaan via clearbit gagal resolve di mesin ini (sudah tercatat di T10-C).
- [ ] `npm run lint` masih merah pra-ada (`any` di `src/lib/ai.ts` & `sound.ts`).

### P7 — Akun uji Pro — SELESAI
- [x] `alyssachalondra@gmail.com` → plan `pro`, 900 gems, screenshot unlimited. (sudah terdaftar; password di-set ulang)
- [x] `alyssachalondra@student.uns.ac.id` → plan `pro`, 900 gems, screenshot unlimited. (sudah terdaftar; password di-set ulang)
- [x] Login terverifikasi lewat `grant_type=password` untuk keduanya.
- [ ] **Rotasi `SUPABASE_SERVICE_ROLE_KEY`** — key ini sempat dikirim lewat chat dan tertulis di `.env.local`; ganti setelah pengujian selesai.

> Dark mode: **tidak diubah** — tetap ada, bisa switch System/Light/Dark dari topbar & Settings.

## T10 — Dev lokal + guard auth + capture video (23 Nov 2026)
- [x] **T10-A** Perbaikan permanen `npm run dev`: binary `@next/swc-win32-x64-msvc` di disk terpotong (16,8 MB dari 136,9 MB) → dlopen gagal → Next jatuh ke WASM → Turbopack mati + `/dashboard` error `invalid type: unit value, expected usize`. Diganti dari tarball registry. Verifikasi: dlopen OK, Turbopack `Ready in 6.0s`, `/` `/login` `/pricing` 200, `/dashboard` 307. Tanpa perubahan file project.
- [x] **T10-B** Guard auth di 6 halaman `(app)` yang memakai `user!.id` (`dashboard`, `internships`, `internships/[id]`, `calendar`, `achievements`, `profile`) — pola sama dengan `groups/page.tsx`. Semua `user!` dibuang (0 sisa).
- [x] **T10-B verifikasi** `npm run build` hijau (19 route, TypeScript 48s, tanpa error). Keenam halaman tanpa login → `307` bersih, tanpa TypeError baru di log dev. `npm run lint` 90 masalah (86 error, 4 warning) — **semuanya pra-ada** di `src/lib/ai.ts`, `src/lib/sound.ts`, dll; nol di 6 file yang diubah (dicek lewat grep atas output lint).
- [x] **T10-C** Playwright + `C:\Edit AI Video\scripts\capture.mjs` (capture per adegan demo brief).
- [x] **T10-C kredensial** akun diterima & dipakai; login email+password berhasil.
- [x] **T10-C capture** 12 tangkapan layar di `C:\Edit AI Video\renders\captures\2026-11-25\` (landing, pricing, login, board, modal Add job, hasil ekstraksi poster, AI writer, match, dashboard, calendar) + `INDEX.md`.
- [ ] **T10-C catatan** ekstraksi poster dijalankan TANPA menyimpan (tombol Save tidak diklik) — nol lamaran tertulis; terpakai 3 gems (1 aksi AI) dari kuota akun.
- [ ] **T10-C temuan** logo perusahaan tidak tampil: `CompanyLogo.tsx` memakai `logo.clearbit.com`, dan DNS mesin ini menyinkronkan domain itu (`ERR_NAME_NOT_RESOLVED`).
- [x] **T10-D — DITUTUP, bukan bug.** Label `ai/page.tsx:158` `"Generate · 3 gems"` **benar**: `GEMS_PER_ACTION = 3` di `src/lib/quota.ts` dan kuota bulanan memang dihitung dalam gems (Free 10 aksi = 30 gems). T3 hanya menghapus potongan gems terpisah di `/api/generate`, lalu diganti `consume_ai_credit` yang juga bernilai 3 gems. Klaim awal saya ("label basi") salah — dikoreksi setelah membaca `quota.ts`. Bukti empiris: satu aksi extract menurunkan angka topbar 17 → 14.

## T11 — Revisi tiga halaman publik (v12, 27–28 Nov 2026)
Rencana P1–P5: panel hero ungu pekat + sisa halaman netral, satu aksen, dark mode ikut
setelan tema yang sama dengan halaman aplikasi. Halaman di dalam aplikasi tidak disentuh.

Sesi 27 Nov 11:36 mati di tengah jalan: blok CSS v12 sempat masuk, tetapi gaya **7 kelas
yang masih dipakai `page.tsx`** ikut terhapus bersama lapisan v11 (`.iq-lp__cards`,
`__cardslot`, `__cardlabel`, `__usercount`, `__livedot`, `__stat--live`, `__cta-bandtext`),
dan `todo.md` keliru menandai P1–P5 selesai. Landing sempat rusak: tiga kartu menumpuk
selebar 1088px tanpa gaya, label dan kartu "live" nyaris tak terbaca.

- [x] **P1** Satu blok token per halaman (`.iq-lp`/`.iq-lg`/`.iq-pr`). Ramp "di atas panel" dilingkupi ke `.iq-lp__panel`/`.iq-pr__hero` — akar 1,04:1 di `/pricing` yang memakai nav/wordmark/fineprint yang sama di atas kertas netral. Pasangan tombol `--pp-btn-bg`/`--pp-btn-ink`.
- [x] **P2** Landing: tiga kartu pratinjau diganti pratinjau daftar lowongan (`.iq-lp__preview`/`.iq-lp__prow` + pil status) atas keputusan user; markup lama dibuang, import `CompanyLogo` ikut hilang.
- [x] **P3** Login: kode rotasi mati (`ROTATION`, `rot`/`setRot`, interval 4 detik) dibuang; preload tinggal satu maskot; tagline statis.
- [x] **P4** Pricing: bug urutan `.iq-pr__plan--featured` diperbaiki (`:not()`) — tombol kartu unggulan sempat jatuh ke 2,7:1 di dark mode; kontras tombol, toggle mata uang, dan catatan status pembayaran dinaikkan.
- [x] **P5** Verifikasi render nyata (Playwright, 32 sel = 3 halaman × 2 tema × 4 lebar + step password): **kontras WCAG 314 → 0**, overflow horizontal **0** di 1440/1024/768/390, error konsol **0** (skrip Google Identity di-stub; `403` di dev murni karena origin `localhost` belum terdaftar di client ID OAuth).
- [x] `npm run build` hijau (19 route, TypeScript 15,2s). `npm run lint` **90 → 86** masalah; dua temuan di berkas yang diubah keduanya pra-ada (diverifikasi dengan menjalankan eslint di worktree HEAD).
- [x] `AGENTS.md` §7.2 mencatat `design-taste-frontend`; §8 baru = pedoman desain halaman publik.
- [ ] **Sisa:** stack override lama di `globals.css` baris ~1514–1792 masih ada. Bukan konflik lagi (v12b menang), tapi berisi aturan mati — hapus sebagai perubahan terpisah, jangan digabung dengan perubahan perilaku.
- [ ] **Sisa:** `/login` baru diukur sampai step password; step *magic link* dan *reset* belum dicek kontrasnya.
- [ ] **Sisa:** belum ada tes otomatis — skrip audit kontras masih sekali pakai di luar repo (`cache/scratch/sloeshots/audit.mjs`). Kalau mau dijaga, pindahkan ke repo + jadikan perintah npm.
- [ ] **Sisa:** belum di-push/deploy; masih kerja lokal di branch `ai-development`.

## T12 — Sistem langganan (7 Des 2026)
Rencana: `tasks/plan.md` (Plan — Sistem Langganan).
- [x] **T12-1** Migrasi `0010_subscription.sql`: `discount_percent`; `apply_paid_pass` (upgrade pertahankan akhir periode, renewal extend, new/lapsed = bulan baru, topup tetap); `consume_ai_credit` (lapse plan kedaluwarsa → free, blok refill tanpa bayar dihapus, basis reset konsisten).
- [x] **T12-2** `plans.ts`: `remainingRatio`/`prorataCharge`/`discountPrice`/`rupiah`/`fmtDate`/`daysLeft` + self-check dev-only.
- [x] **T12-3** `quota.ts`: plan efektif (lapse) + `planEndsAt`.
- [x] **T12-4** `payments.ts`: blokir same-plan + downgrade (`already_subscribed`/`not_upgrade`), prorata upgrade, diskon per akun (server-side).
- [x] **T12-5** `/pricing`: kartu aktif vs upgrade, harga coret, catatan sisa bulan + FAQ aturan.
- [x] **T12-6** Profile: kartu **Subscription** + pop-up edukasi (`SubscriptionCard`, modal `iq-modal`).
- [x] **T12-7** `UpgradeButton`: pesan blokir/upgrade ditampilkan apa adanya.
- [x] Verifikasi: `npm run build` hijau (19 route, TS OK); `npm run lint` 85 masalah, **nol** di file yang diubah; smoke `/pricing` + `/` = 200.
- [ ] **Wajib (user):** jalankan `supabase/migrations/0010_subscription.sql` di Supabase (SQL Editor). Sebelum ini dijalankan, perilaku lama masih jalan (tanpa error, tapi fitur baru dorman).
- [x] Push ke `main` + `ai-development` — commit `a3735ba`; Vercel tayang; `sloe.my.id/pricing` = 200 dengan FAQ baru.

### Verifikasi T12 (bukti)
- Build: `✓ Compiled successfully`, `Finished TypeScript`, 19/19 static pages.
- Lint: 85 masalah (81 error, 4 warning) — semua pra-ada (`ai.ts`, `sound.ts`, `StatusActions`, `StreakCelebration`, `privacy`, `profile` 3× `any`) ; 0 di `plans.ts`/`quota.ts`/`payments.ts`/`midtrans.ts`/`SubscriptionCard`/`UpgradeButton`/`pricing/page`.
- Runtime: `GET /pricing` 200, `GET /` 200; HTML memuat harga + FAQ "Sudah langganan".

## T13 — Midtrans settlement → aktivasi otomatis (7 Des 2026)
Fokus: jalur Midtrans, sinkron status, aktivasi paket. Temuan sistemik lintas akun:
1. **Grant tak atomik & retry ditelan**: `settlePass` flip status lalu `apply_paid_pass`; bila grant gagal pasca-flip, percobaan ulang berhenti di "already paid" → hak paket **hilang permanen** untuk akun mana pun.
2. **Sync hanya di `?paid=1`**: pembeli yang menutup layar GoPay/QRIS tak pernah menyentuh callback → tak pernah sync → paket tak aktif.
3. Webhook adalah jalur opsional (bergantung notification URL Midtrans); jika URL belum di-set, webhook tak pernah datang untuk semua transaksi.
- [x] `0011_pass_grant.sql`: `passes.applied_at` + `apply_paid_pass` idempoten & bisa diulang (guard `applied_at`, stamp di akhir, satu transaksi) + aturan periode T12.
- [x] `pass-settle.ts`: `settlePass` **selalu** panggil `apply_paid_pass` (tak hanya saat flip) dan tak menulis null menimpa field; `syncUserPasses` = (1) pending → cek Midtrans → settle, (2) paid tanpa `applied_at` → re-apply. Semua idempoten.
- [x] Sync dipanggil di **Pricing, Profile, Dashboard** tiap buka (bukan hanya `?paid=1`), sebelum baca kuota.
- [x] `fetchTransactionStatus`: `AbortSignal.timeout(4000)` — render tak menggantung bila Midtrans lambat.
- [x] Webhook tetap verifikasi signature SHA-512 + cek jumlah + guard status; kini aman notifikasi ganda & bisa diulang.
- [x] Build hijau (19 route), lint 85 masalah (0 di file yang diubah).
- [ ] **Wajib (user):** jalankan `supabase/migrations/0010_subscription.sql` lalu `0011_pass_grant.sql` di Supabase SQL Editor.
- [ ] Proses `SLOE-PLUS-MXD6H5N3-8DEF8A`: setelah deploy, buka Profile/Dashboard dengan akun itu (auto-settle), atau "Resend notification" di dashboard Midtrans. (Tak ada kredensial DB/service-role di mesin ini untuk menjalankannya langsung.)

## T14 — 10 Grup Resmi Sloe + Filter Jurusan/Jenis Perusahaan (10 Des 2026)

Plan terpisah: `tasks/plan-groups-official.md` (**jangan** timpa `tasks/plan.md`).
Keputusan user: Opsi B (script penarik lokal, Rp0 — `jobfind.ts` TIDAK dipakai untuk seed massal);
service role boleh dipakai via `process.env` di `scripts/*.mjs`; insert 10 grup langsung ke
`study_groups` (bypass limit 2 grup).

### Fase 1 — Fitur (SELESAI, menunggu migrasi dijalankan user)
- [x] **T14-1** Migrasi `0012_group_job_tags.sql`: `major_tags`, `company_type`, `expires_at` (+trigger), `is_active`, index GIN, `profiles.daily_save_used`, RPC `group_save_quota()` + `consume_group_save()`. (Belum dijalankan di Supabase — fitur dorman sampai dijalankan.)
- [x] **T14-2** `src/lib/group-tags.ts` (satu sumber kebenaran filter + self-check dev-only, 9 kasus).
- [x] **T14-3** `src/lib/group-save.ts` (kuota server-authoritative + fallback dorman = unlimited).
- [x] **T14-4** `groups.ts`: tag di `addGroupInternship` (fallback buang kolom bila belum migrasi) + action `saveGroupInternshipToMine`.
- [x] **T14-5** `GroupAddModal`: input "Majors (comma separated)" + select "Company type".
- [x] **T14-6** `groups/[id]/page.tsx`: filter `is_active` + `expires_at` dengan fallback ke query lama; kirim `saveQuota`.
- [x] **T14-7** `GroupDetailClient`: filter bar chip (Jurusan + Jenis Perusahaan, AND real-time), paginasi 18/batch ("Load more"), penghitung hasil, empty state, sisa kuota + prompt upgrade. State filter+paginasi digabung satu state (menghindari `setState` di `useEffect`).
- [x] **Checkpoint Fase 1**: `npm run build` hijau (`✓ Compiled successfully in 14.5s`, TypeScript OK, 19/19 halaman). `npm run lint` **85 masalah = persis baseline** (0 temuan baru; sisa temuan di `groups.ts` & `GroupAddModal` pra-ada).

### Fase 2 — Seed (T14-8 selesai; target 100/grup TERBUKTI tidak tercapai dari satu sumber)
- [x] **T14-8** `scripts/pull-jobs.mjs` — tarik halaman publik Karirhub Kemnaker (robots.txt `Allow: /`; `/api/` **tidak** dipakai), verifikasi HTTP 200 + `status=published` + belum kedaluwarsa, klasifikasi berbobot, ekspor CSV+JSON. Hasil: **1300 lowongan aktif** dari 1411 diambil (0 gagal HTTP). **Hanya FEB ≥100** (152); 9 grup lain 6–82. FT 20 · FEB 152 · FH 6 · Fasilkom 36 · FISIP 82 · Psikologi 17 · FMIPA 26 · Pertanian 25 · FIB 40 · Magang 36 · tak masuk grup 872.
- [ ] **T14-8b (BLOKIR — butuh keputusan user)** Target ≥100/grup tidak realistis dari Karirhub saja: FH hanya 0,46% dari populasi → butuh ~21.700 lowongan. Opsi: turunkan target per grup / tambah sumber lain / gabungkan lowongan sejenis.
- [ ] **T14-8c (opsional)** Klasifikasi masih ada false positive (mis. "SPB Promotor Gadget" → Fasilkom, "SALES LAPANGAN" → Pertanian). Naikkan `MATCH_FLOOR` atau wajibkan hit di judul.
- [x] **T14-1b** Trigger `0012` di-resync: UPDATE yang menggeser `deadline` memperbarui `expires_at`. `npm run build` hijau (exit 0) → SQL final.
- [ ] **T14-9** `scripts/seed-official-groups.mjs` (10 grup `support@sloe.my.id`, ringkasan + konfirmasi sebelum tulis).
- [ ] **T14-10** Cetak 10 nama grup + join code.
- [ ] **T14-13 (higiene)** `data/job-pulls/` (762 KB CSV) belum masuk `.gitignore`.

### Fase 3 — Auto-expire (menunggu approval)
- [ ] **T14-11** Cron harian: `is_active=false` untuk lewat deadline / umur ≥30 hari (10 grup resmi saja).
- [ ] **T14-12** Isi ulang `N` lowongan baru per grup agar stok tetap ≥100.

- [x] ~~**Wajib (user):** jalankan `0012_group_job_tags.sql`~~ Sudah dijalankan Claude di produksi lewat konektor Supabase (14 Des 2026).

## T15 — Persiapan promosi: performa, kepercayaan, atribusi, kode promo, migrasi otomatis (14 Des 2026)
Atas permintaan user ("perbaiki semua"). Diverifikasi di workspace: `npm run build` hijau, `tsc` bersih, migrasi 0001 sampai 0013 jalan di Postgres lokal (PGlite).
- [x] **T15-1 Aset ringan.** PNG di `public/` dikecilkan ke 2x ukuran tampil + kuantisasi (≈45 MB → 3,2 MB; `mascot-hero` 2,6 MB → 98 KB, `welcomee` 2,4 MB → 109 KB). Nama file dan angka `mascot-assets.ts` tidak berubah (geometri berbasis rasio). `og.png` jadi 1200×630.
- [x] **T15-2 Lottie.** `signature-pose.json` 9,0 MB → 305 KB (gambar tertanam diperkecil + WebP, w/h deklarasi tetap); `sloth-beanbag` 351 → 309 KB, `sloth-loading` 225 → 181 KB, `sloth-sigh` 185 → 106 KB. `sloth-levelup` dibiarkan (tidak mengecil).
- [x] **T15-3 Landing di-cache.** Hitungan akun dan testimoni dibaca lewat anon key + `unstable_cache` (`src/lib/public-data.ts`), bukan per kunjungan. Service-role key DIHAPUS dari landing (AGENTS §3.8); hitungan memakai RPC `public_user_count()`. Hitungan disembunyikan di bawah 100 akun (`MIN_PUBLIC_USER_COUNT`).
- [x] **T15-4 Copy Bahasa Indonesia** di landing, pricing, metadata/OG, form ulasan. "Built for students" diganti framing pencari kerja umum. Halaman di dalam aplikasi MASIH Bahasa Inggris (follow-up).
- [x] **T15-5 Seksi "Datamu aman"** di landing (privasi, hapus akun, refund), isinya sama dengan /privacy dan /refund.
- [x] **T15-6 Kanal bayar dari satu daftar.** `ENABLED_PAYMENTS` + `paymentChannelsText()` di `midtrans.ts`, bisa diubah lewat env `MIDTRANS_ENABLED_PAYMENTS`. /pricing, /refund, /privacy tidak lagi menyebut QRIS/ShopeePay/Alfamart yang belum aktif.
- [x] **T15-7 Atribusi signup.** `AttributionCapture` (root layout) menyimpan utm_* pertama di cookie `sloe_attr`; `AttributionSync` (AppShell) menyalinnya sekali ke profil lewat RPC `set_signup_attribution`. Kolom `profiles.utm_*` + `attributed_at`.
- [x] **T15-8 Kode promo.** Tabel `promo_codes` + `promo_redemptions`, RPC `redeem_promo_code` (auth.uid(), satu kode per akun seumur hidup, tidak menimpa paket berbayar yang aktif). Form di /pricing (`?promo=KODE` terisi otomatis) dan kartu Subscription. Login kini menghormati `?next=` dan `?plan=` (kembali ke /pricing setelah daftar).
- [x] **T15-9 Nudge deadline.** Dashboard menyorot lowongan yang tutup ≤3 hari dan mengarahkan ke cek skor CV.
- [x] **T15-10 Migrasi otomatis.** `scripts/migrate.mjs` + `npm run db:migrate|db:status` + `.github/workflows/db-migrate.yml`. Baseline 0012 dipakai sekali di run pertama.
- [x] **T15-11 Lint** 85 → 55 (kutip tak ter-escape di privacy/terms/dll diganti kutip tipografis). Sisa: 44 `any` + set-state-in-effect lama.
- [x] **T15-12** `/privacy` menyebut OpenRouter (Gemini/DeepSeek), Midtrans, Vercel Analytics, dan cookie `sloe_attr`. T6-F3 sudah tertutup oleh 0011 (`applied_at` juga menjaga cabang topup).
- [x] `.gitignore` menambah `/data/job-pulls/` (T14-13).
- [x] 0012 dan 0013 sudah diterapkan di produksi oleh Claude (konektor Supabase), tabel `_sloe_migrations` sudah berisi 0001 sampai 0013 (0001 sampai 0011 sebagai baseline).
- [ ] **Wajib (user):** tambahkan secret `SUPABASE_DB_URL` di GitHub (Settings → Secrets → Actions) dan file `.github/workflows/db-migrate.yml` ke repo, supaya migrasi berikutnya jalan otomatis saat merge ke `main`.
- [ ] **Wajib (user):** aktifkan QRIS/ShopeePay di dashboard Midtrans, lalu set `MIDTRANS_ENABLED_PAYMENTS` di Vercel.
- [ ] **Wajib (user):** rotasi `SUPABASE_SERVICE_ROLE_KEY` (T7) dan daftarkan origin produksi di OAuth client Google.
- [ ] Folder kosong `src/app/api/mayar/` bisa dihapus manual (tidak berisi route).
- [ ] Follow-up: terjemahkan halaman di dalam aplikasi; rapikan 44 `any`; klaim "tidak dipakai untuk melatih model" di /privacy perlu dicek ulang untuk DeepSeek via OpenRouter.

## T16 — Grup loker resmi + kampanye UGC (14 Des 2026)
Detail dan cara admin: `docs/growth/official-groups-and-ugc.md`.
- [x] **T16-1** Grup resmi milik `support@sloe.my.id` di produksi: `SLOEFT` (114 lowongan), `SLOEFEB` (121), `SLOEFH` (91). Sumber LinkedIn via Monid, bertag jurusan + jenis perusahaan. Menggantikan rencana 10 grup Karirhub (T14-9) untuk tiga fakultas ini.
- [x] **T16-2** Link undangan `/groups?join=KODE` (lewat signup kalau belum login, kode terisi otomatis).
- [x] **T16-3** Migrasi `0014_ugc_campaign.sql` (tabel `ugc_claims`, RPC `submit_ugc_claim` via auth.uid(), `review_ugc_claim` khusus admin, view `ugc_review_queue`). Diuji di PGlite lalu diterapkan di produksi.
- [x] **T16-4** `src/lib/ugc.ts`, `src/app/actions/ugc.ts`, `UgcCampaignCard` di Profile, satu baris ajakan di Dashboard untuk pengguna Free. Build hijau, lint tetap 55.
- [ ] **T16-5** Segarkan grup resmi tiap 1 sampai 2 minggu (FH paling cepat turun di bawah 100). Tambah grup berikutnya: Fasilkom/IT, FISIP, Psikologi.
- [ ] **T16-6** Postingan induk kampanye UGC di X/TikTok + balasan publik untuk tiap klaim yang disetujui.
- [ ] **T16-7** Akun/data demo supaya peserta UGC bisa merekam layar tanpa membuka data pribadi.

## T17 — Desain baru landing + pricing, kampanye UGC terlihat, upgrade di Profile, performa (14 Des 2026)
- [x] **T17-1** Kode promo produksi: `SLOE30` (Plus 30 hari, 50 slot, s/d 12 Feb 2027) dan `AMBASSADOR` (Pro 60 hari, 5 slot, s/d 14 Mar 2027).
- [x] **T17-2** Landing dan pricing ditulis ulang dengan gaya pastel Momo dari referensi `sloe-landing.html` / `Plans | Sloe.html`. Satu berkas `src/app/public.css` (scope `.slp`), komponen `PublicNav`/`PublicFooter`/`PublicMotion`. 443 aturan `.iq-lp`/`.iq-pr` lama dihapus dari `globals.css`. Isi dicek ulang ke kode: XP (+10 tambah, +25 terkirim), batas grup (buat 2/10/tanpa batas, gabung 10/30/tanpa batas, tidak ada batas anggota), simpan grup Free 10/hari, kanal bayar dari `ENABLED_PAYMENTS`. Maskot dari `public/`. Kontras WCAG lolos terang dan gelap, nol overflow di 1440/1024/768/390.
- [x] **T17-3** Kampanye UGC tampil di landing (`#kampanye`), pricing, pita `UgcCampaignBanner` di semua halaman aplikasi (bisa ditutup 7 hari, tidak tampil di Profile). Baris ajakan lama di dashboard dihapus supaya tidak dobel.
- [x] **T17-4** Profile: blok "Tingkatkan paket" di kartu Subscription (Plus/Pro dengan harga diskon/prorata dari server, tombol checkout langsung, top-up 10 aksi).
- [x] **T17-5** Tips Momo saat menunggu (`LoadingTips`, `src/lib/tips.ts`): loading halaman, generate AI, cek CV, Job Finder, baca poster (sekarang pakai Lottie `sloth-loading`).
- [x] **T17-6** Performa: `vercel.json` region `hnd1` (Tokyo, sama dengan Supabase; sebelumnya iad1 Washington). `getAuthUser` (React cache) supaya auth dicek sekali per request. Layout, Profile, dan cek lencana menjalankan kueri bersamaan. `syncUserPasses` hanya memeriksa pesanan pending 48 jam terakhir.
- [ ] **T17-7** Cek di produksi setelah deploy: Vercel → Project → Settings → Functions harus menunjukkan region hnd1. Bandingkan waktu buka dashboard sebelum/sesudah.
- [x] **T17-8** `ai-development` di-merge (fast-forward) ke `main` atas persetujuan user, 14 Des 2026 17.15 WIB.
- [x] **T17-9** Login didesain ulang dengan gaya landing (`.slp-lg__*` di `public.css`), Momo bergelayut di tepi kartu (`.slp-hang`), tips Momo selama proses masuk, pilihan bahasa ID/EN (bawaan ID, `localStorage sloe-lang`). Aturan `.iq-lg` lama dihapus dari `globals.css`.
- [x] **T17-10** Landing: bagian harga ringkas (`#harga`), Momo penutup bergelayut di kartu.
- [x] **T17-11** Versi Bahasa Indonesia untuk halaman di dalam aplikasi (dashboard, lamaran, AI, grup, profil, settings) dengan pilihan ID/EN yang sama dengan login. Selesai di T19-3.

## T18 Halaman publik berbahasa Inggris, grup Magang, filter grup (14 Des 2026 malam)

- [x] **T18-1** Landing, pricing, nav/footer publik, metadata root (`lang="en"`, OG `en_US`) ke Bahasa Inggris. Login bawaan EN, pilihan ID tetap ada.
- [x] **T18-2** Teks kampanye UGC, kartu upgrade Profile, form kode promo, pesan `actions/promo.ts` dan `actions/ugc.ts`, label hadiah `lib/ugc.ts` ke Bahasa Inggris agar senada dengan aplikasi.
- [x] **T18-3** Grup resmi keempat `SLOEMAGANG` (98 lowongan magang/MT dari LinkedIn) di produksi, masuk `OFFICIAL_GROUPS`.
- [x] **T18-4** Filter grup: pencarian teks + kota (`lib/group-tags.ts`, `GroupDetailClient`). Tanpa filter gaji/remote/tanggal seperti Job Finder beta.
- [x] **T18-5** Metrik sheet mengecualikan 6 akun milik owner (semua plan aktif adalah akun uji). Tugas terjadwal harian ikut mengecualikan.
- [x] **T18-6** `tips.ts` (tips saat memuat) ke Bahasa Inggris, termasuk kode SLOEMAGANG dan filter grup baru.

## T19 Batas grup per paket, Program Kreator Grup, bahasa ID di aplikasi (14 Des 2026 malam)

- [x] **T19-1** Migrasi `0015_group_caps_creator_rewards.sql`: Free gabung 3 / buat 2 / maks 10 anggota per grup miliknya, Plus 10/30/anggota tanpa batas, Pro tanpa batas. Batas dibaca dari langganan yang masih aktif (`paid_plan_active`), grup milik sendiri tidak dihitung sebagai gabung, grup resmi tanpa batas anggota. Diuji di PGlite bersama 0001 sampai 0015 (dua kali, idempoten).
- [x] **T19-1b** 0015 dijalankan di produksi 15 Des 2026 lewat konektor Supabase (dikonfirmasi pemilik), tercatat di `_sloe_migrations`. Grup resmi tanpa batas anggota, tidak ada akun Free yang sudah melewati batas 3 grup. Secret `SUPABASE_DB_URL` diisi pemilik 15 Des 2026, workflow db-migrate lulus (run 49466199846: "Nothing to apply").
- [x] **T19-2** Program Kreator Grup: tabel `creator_reward_claims`, RPC `creator_reward_status`, `submit_creator_reward_claim`, admin `review_creator_reward_claim`, `mark_creator_reward_paid`, view `creator_reward_review_queue`. Tingkat 50/150/500 anggota aktif = Rp25.000/75.000/250.000 total per grup, naik tingkat dibayar selisih. Panel pemilik di halaman grup, teaser di Groups, blok di landing (#kampanye), FAQ pricing, Terms §15.
- [x] **T19-3** i18n aplikasi: `src/lib/i18n` (core, server `getT`, client `useT`, `id.ts`). Kunci = teks Inggris, cookie `sloe-lang` (+ localStorage untuk login). Pilihan bahasa di Settings. Halaman publik tetap Inggris.
- [ ] **T19-4** Tag data dari DB (jurusan, jenis perusahaan grup resmi, tingkat jabatan Job Finder) masih Bahasa Indonesia di mode Inggris. Tanggal (fmtShort) masih singkatan bulan Inggris di mode ID. Bahasa hasil AI belum mengikuti pilihan bahasa.
- [x] **T19-5** Logo perusahaan: Clearbit dibuang (layanannya sudah mati, satu request sia-sia per kartu). Logo hanya untuk perusahaan di `KNOWN_DOMAINS` (`src/lib/helpers.ts`) lewat favicon Google, globe 16 px dianggap kosong. Selain itu tampil Momo (`public/momo-logo.webp`, 5 KB). Domain yang gagal diingat selama kunjungan.


## T20 Aset video demo per fitur (15 Des 2026)

- [x] **T20-1** Akun demo `demo@sloe.my.id` (Nadia Putri, Pro, level 6) dengan 16 lowongan contoh, 3 grup resmi, grup sendiri "Loker Anak TI 2026" (kode DEMOTI). Data bisa dikembalikan dengan `scripts/demo-seed.sql` (idempoten). Akun dikecualikan dari metrik. Password hanya di `.env` laptop.
- [x] **T20-2** `marketing/demo-video`: Playwright merekam UI asli per fitur (CDP screencast, tunggu AI dipercepat 8×, tap dan kursor dicatat), Remotion menyusun `Combo` 9:16, `Phone` dan `Laptop` transparan (ProRes 4444). Dikecualikan dari tsconfig, eslint, dan Vercel aplikasi utama. Pipeline rekam dan render diuji di container terhadap halaman lokal.
- [ ] **T20-3** (7 dari 9 fitur sudah direkam, sisa poster dan writer sudah diperbaiki 16 Des) Jalankan `npm run capture` di laptop terhadap produksi, perbaiki penanda tombol yang gagal (lihat `out/capture-errors/`).
- [ ] **T20-4** Teks/caption Bahasa Indonesia di atas klip (setelah rekaman jadi).

## T21 Email aplikasi pindah ke Resend milik pemilik (15 Des 2026)

- [x] **T21-1** Domain `sloe.my.id` diklaim dari akun Resend lama ke akun Resend pemilik (region ap-northeast-1). DKIM baru di Vercel DNS (`resend._domainkey`), CNAME `rsend`, TXT klaim. Zoho tetap untuk inbox (MX, SPF, DKIM `zoho._domainkey`).
- [x] **T21-2** `RESEND_API_KEY` (sending only, khusus domain sloe.my.id) dan `SEND_EMAIL_HOOK_SECRET` di Vercel production. Form feedback sekarang ikut terkirim (sebelumnya kunci Resend tidak ada di Vercel).
- [x] **T21-3** Email auth bergaya landing baru: Supabase Send Email hook ke `src/app/api/auth/send-email/route.ts` (tanda tangan Standard Webhooks), template di `src/lib/email/templates.ts`, gambar Momo di `public/email/`. Tautan tetap URL verifikasi Supabase, alur login tidak berubah.
- [x] **T21-4** (aktif 15 Des, dua link login terkirim lewat hook, status delivered) Aktifkan hook di Supabase Dashboard (Authentication > Hooks > Send Email > HTTPS `https://sloe.my.id/api/auth/send-email`, secret sama dengan `SEND_EMAIL_HOOK_SECRET`). Sampai ini aktif, Supabase masih mencoba SMTP lama.
- [x] **T21-5** Tugas terjadwal "Laporan email Sloe harian" (07.34 WIB): ringkasan Zoho Mail, pengiriman Resend, pendaftar, push ke HP.
- [x] **T21-6** Impor poster: alamat email atau domain tanpa https di kolom link tidak lagi memblokir simpan (email pindah ke catatan, domain diberi https://). Prompt ekstraksi ikut diperjelas.

## T22 Persetujuan email dan check-in founder (17 Des 2026)

- [x] **T22-1** Migrasi `0016_email_updates_and_profile_lockdown.sql`: kolom `email_updates` dan `email_updates_at`. Diuji di PGlite bersama 0001 sampai 0015 dan dijalankan dua kali.
- [x] **T22-2** KEAMANAN (ditemukan 17 Des): pengguna login bisa mengubah sendiri `plan`, `ai_credits`, `credits_reset_at`, `xp`, `discount_percent` lewat Supabase langsung, dan `add_xp` bisa dipanggil siapa saja (termasuk tanpa login) untuk akun mana pun. 0016 mencabut hak UPDATE tingkat tabel dan hanya memberi kolom yang memang diubah aplikasi. `add_xp` hanya untuk diri sendiri, 0 sampai 200.
- [x] **T22-3** 0016 dijalankan di produksi 18 Des atas persetujuan pemilik (dicek: plan dan kredit tidak bisa diubah dari browser, add_xp tertutup untuk anon), lalu merge ke `main`.
- [x] **T22-4** Kartu "Boleh aku kirim email sesekali?" di dashboard (sekali, selama belum memilih), toggle "Email update dari Alyssa" di Pengaturan menggantikan switch "Segera hadir", kebijakan privasi diperbarui.
- [ ] **T22-5** Segmen Resend "Sloe updates" dan broadcast pertama (draf di `docs/growth/founder-checkin-email.md`), kirim setelah ada yang setuju dan pemilik menyetujui teksnya.
