# Product Brief Sloe untuk Promosi

Disusun 14 Desember 2026, diperbarui sore harinya setelah perbaikan T15 (lihat tasks/todo.md) dari pembacaan folder proyek. Kalau dokumen lain bertentangan dengan kode, kode yang benar. Bagian 9 mencatat semua selisih yang ditemukan.

## 1. Identitas

- Nama produk: **Sloe** (nama repo masih `internquest`). Domain: sloe.my.id. Kontak: support@sloe.my.id
- Maskot: Momo si sloth. Tema visual halaman publik: ungu pekat, mode terang dan gelap mengikuti setelan tema
- Posisi: portal dan asisten pencari kerja umum (penuh waktu, part-time, kontrak, remote, magang). Bukan lagi aplikasi khusus magang (AGENTS.md bagian 4). Hindari framing "internship only" di semua copy
- Pemilik: Alyssa. Tahap: siap promosi, pembayaran Midtrans sudah live di sloe.my.id

## 2. Target pengguna

Pencari kerja Indonesia usia 20 sampai 27 tahun.

| Segmen | Porsi |
|---|---|
| Mahasiswa tingkat akhir cari magang | 40% |
| Fresh graduate cari kerja pertama | 35% |
| Job hunter aktif 1 sampai 4 tahun pengalaman | 25% |

Kebiasaan yang relevan untuk konten: apply malam hari dari HP, banyak tab terbuka, deadline dicatat di chat sendiri, folder screenshot poster yang tidak pernah dipakai, grup WhatsApp loker yang isinya forward.

## 3. Masalah dan janji nilai

Lamaran tersebar di galeri, email, notes, dan kalender. Deadline kelewat dan tidak jelas lamaran mana yang masih jalan.

Janji inti: satu tempat untuk semua lamaran. Tempel link, poster, atau screenshot, lalu Sloe membaca perusahaan, posisi, dan tanggal tutup. Setiap lamaran punya status, deadline, dan skor kecocokan CV. Draf surat lamaran dibuat dari CV dan deskripsi lowongan.

Landing page memakai tiga langkah: tambah lowongan, atur tanggal tutup, kirim draf.

## 4. Fitur yang benar-benar ada di kode

- **Simpan lowongan** dari link, poster, atau screenshot (ekstraksi AI). Ada unggah dan baca CV
- **Daftar lamaran** dengan status (saved, applied, screening, test, interview, offer), deadline, checklist, dan kalender
- **CV match score** terhadap deskripsi lowongan
- **AI Writer** dengan 16 jenis: motivation letter, cover letter, tell me about yourself, why hire you, why this company, strengths, weaknesses, career goals, expected salary, short bio, professional summary, reason for applying, email ke HR, follow-up email, thank you email, reference request. Bisa atur nada dan panjang
- **AI Job Finder (BETA)**: filter tipe perusahaan, level (default Magang), jurusan, bidang, penempatan, jumlah hasil (default 5). Tautan hasil diperiksa dulu dan yang mati dibuang. Memakai 1 aksi AI, tidak dipotong kalau hasil kosong
- **Grup** dengan kode untuk dibagikan ke teman kelas. Anggota bisa berbagi lowongan. Filter jurusan dan jenis perusahaan sudah dikodekan, tapi butuh migrasi 0012 (lihat bagian 10)
- **Gamifikasi**: XP, level, streak harian, 8 badge. Ekonomi XP dan Gems sengaja dibuat langka (AGENTS.md bagian 5)
- **Portfolio builder** (Plus ke atas)
- Testimoni publik di landing, hapus akun mandiri, halaman Terms, Privacy, dan Refund

## 5. Paket dan harga (sumber: `src/lib/plans.ts`, `src/lib/quota.ts`, `/pricing`)

| | Free | Plus | Pro |
|---|---|---|---|
| Harga | Rp0 | Rp19.900 per bulan ($4.99) | Rp39.900 per bulan ($9.99) |
| Aksi AI | 3 per hari, reset 00.00 WIB | 100 per bulan | 300 per bulan |
| Baca poster otomatis | 3 per hari | Tanpa batas | Tanpa batas |
| Grup | 2 grup, maks 10 anggota | 10 grup, maks 30 anggota | Tanpa batas |
| Portfolio builder | Tidak | Ya | Ya |

- Top-up: 10 aksi AI Rp10.000 ($2.99), tidak mengubah paket
- Tracker, kalender, dan checklist gratis di semua paket
- Aksi AI = baca poster atau screenshot, skor CV, draf surat atau email, dan pencarian Job Finder
- Sifat langganan: **prabayar satu bulan, tanpa auto-renew**. Paket sama tidak bisa dibeli dua kali dalam bulan berjalan. Upgrade Plus ke Pro bayar selisih prorata dan tanggal berakhir tidak berubah
- Ada diskon per akun (kolom `discount_percent`) dan **kode promo** (migrasi 0013: `promo_codes`, RPC `redeem_promo_code`, satu kode per akun). Link KOL: `sloe.my.id/pricing?promo=KODE`
- Atribusi signup: utm_* pertama disimpan di `profiles.utm_source/medium/campaign/content`. Link pendek: /tt, /ig, /yt, /th, /x

## 6. Pembayaran

- Rupiah via **Midtrans Snap**. Kanal diatur satu daftar `ENABLED_PAYMENTS` di `src/lib/midtrans.ts` (env `MIDTRANS_ENABLED_PAYMENTS`). Default: GoPay, Mandiri, BNI, BRI, Permata, CIMB Niaga VA. **QRIS dan ShopeePay menunggu aktivasi di dashboard Midtrans.** Teks cara bayar di /pricing dan /refund mengikuti daftar ini. Invoice kedaluwarsa 24 jam
- Dolar via **Polar** (Merchant of Record, pajak dan refund ditangani Polar). Kalau Polar belum dikonfigurasi, tombol menampilkan "Card payment opens soon"
- Paket aktif otomatis setelah pembayaran lunas (webhook plus sinkron saat buka Pricing, Profile, atau Dashboard)

## 7. Kebijakan yang boleh dikutip di promosi

- Refund penuh dalam 14 hari kalau pemakaian di bawah 10 aksi AI (paket) atau top-up belum terpakai. Gagal layanan dapat refund penuh
- Tanpa kartu kredit untuk mulai, tidak ada biaya pembatalan
- Data bisa dihapus lewat Settings (jawaban langsung untuk keberatan soal keamanan CV)

## 8. Bukti sosial dan suara pelanggan

- Testimoni di landing berasal dari tabel `testimonials` (asli dari pengguna). Jumlah pengguna di landing dibaca langsung dari database dan tidak ditampilkan kalau tidak tersedia. Jangan mengklaim angka yang tidak terhitung
- Panel simulasi 20 pembeli (folder `founder/panel`): 1 dari 20 membeli (5%). Ini simulasi, bukan pelanggan nyata, dan sampelnya tipis
  - Alasan menolak: gratis sudah cukup (11), kebiasaan lama seperti Sheets atau WA (4), takut data CV dan layanan mati (2), harga (2)
  - Pemicu yang disebut untuk berubah: teman atau kampus sudah pakai dan bercerita dapat interview, kejelasan lokasi data dan hapus data, impor dari Google Sheets, trial Plus sebulan, paket mahasiswa setahun di bawah Rp50.000, kena limit saat deadline dekat, apply 20 sampai 30 lowongan per bulan
  - Rentang harga simulasi: Rp5.048 sampai Rp39.778, Rp19.900 masih di dalam rentang

Implikasi: pembelian pertama paling mungkin datang dari pengguna yang sudah aktif dan kena batas harian, bukan dari iklan dingin.

## 9. Selisih dokumen dan kode (status 14 Des sore: poin 2 dan 4 sudah diperbaiki di kode)

1. **Kuota gratis**: `founder/pitch.md` dan beberapa komentar lama menulis "10 aksi AI per bulan". Kode dan landing: **3 aksi AI per hari + 3 baca poster per hari**. Konstanta `PLAN_CREDITS.free = 10` di `quota.ts` tidak dipakai untuk Free
2. **QRIS dan ShopeePay**: ditulis di `pitch.md`, todo T6, dan halaman Refund. Kode `midtrans.ts` tidak mengaktifkannya. Jangan promosikan "bayar pakai QRIS" sampai diaktifkan
3. **Paddle**: todo T6 menyebut Paddle. Kode dan halaman Pricing memakai Polar. Folder `api/mayar` dan `api/polar` juga ada (sisa percobaan provider)
4. **Bahasa**: landing, pricing, dan sebagian besar UI berbahasa Inggris, sedangkan target dan rencana pemasaran berbahasa Indonesia. Landing menyebut "For students and fresh graduates" dan footer "Built for students", padahal posisi produk sudah portal kerja umum
5. **Job Finder**: rencana pemasaran menulis sumbernya JobStreet dan LinkedIn. Saya belum membaca `src/lib/jobfind.ts`, jadi klaim sumber itu belum terverifikasi
6. `Decisions Log/Pricing_Strategy.md` dirujuk beberapa file tapi tidak ada di folder ini

## 10. Cek kesiapan sebelum promosi besar

Status terbaru ada di tasks/todo.md T15 dan di Sheet Rencana Marketing Sloe: https://claude.ai/artifact/V11JvnDymaZ7kYNhYBPGZb (tab Rencana Kerja). Daftar di bawah adalah kondisi awal sebelum T15.

Dari `tasks/todo.md`, belum jelas statusnya:

- [ ] Migrasi `0010_subscription.sql`, `0011_pass_grant.sql`, `0012_group_job_tags.sql` harus dijalankan manual di Supabase SQL Editor. Sebelum itu fitur prorata, aktivasi otomatis yang tahan ulang, filter grup, dan batas simpan harian dorman
- [ ] T6-F2: webhook Midtrans pernah membalas 401 dan penyebabnya belum dipastikan. Uji ulang notifikasi untuk order top-up lama
- [ ] Order `SLOE-PLUS-MXD6H5N3-8DEF8A` perlu diselesaikan (buka Profile atau Dashboard dengan akun itu, atau kirim ulang notifikasi dari dashboard Midtrans)
- [ ] T6-F3: cabang `topup` di `apply_paid_pass` belum idempoten sendiri
- [ ] Rotasi `SUPABASE_SERVICE_ROLE_KEY` (pernah terkirim lewat chat dan tertulis di `.env.local`)
- [ ] `signature-pose.json` (Lottie hero) berukuran sekitar 9 MB dan lambat di jaringan seluler. Penting karena trafik TikTok dan Reels mayoritas dari HP
- [ ] Login dengan Google: origin produksi harus terdaftar di OAuth client
- [ ] Rencana 10 grup resmi (T14) terblokir keputusan target 100 lowongan per grup. Dari Karirhub baru FEB yang melewati 100
- [ ] Lint punya 85 masalah lama (di luar file yang baru diubah)
- [ ] `docs/security-audit/SECURITY_AUDIT_HANDOFF.md` ada tapi belum saya tinjau untuk brief ini

## 11. Rencana pemasaran yang sudah ada (`docs/MARKETING_PLAN.md`, 2 Des 2026)

- Anggaran tunai Rp475.000 dari batas Rp500.000. Format konten awal tanpa wajah (screen record, visual Momo, carousel)
- Tiga kanal: (1) konten organik TikTok, Reels, Shorts, (2) seeding komunitas plus buzzer UGC Threads dan X plus barter micro-KOL, (3) boost mikro untuk konten yang sudah terbukti
- Target 14 hari: 300 sampai 600 pendaftar, 100 sampai 200 pengguna aktif mingguan, 5 sampai 15 pembeli pertama. Metrik utama: pengguna aktif mingguan yang mencatat minimal satu lamaran
- Naskah siap pakai tersedia: carousel 7 slide, pesan komunitas, brief buzzer, DM KOL, skrip video 30 detik
- Rencana tambahan (`tasks/plan-ugc-subscription-tips.md`, belum disetujui dan belum dibuat): program klaim UGC dengan hadiah menurut jumlah views (2 ribu views = 1 bulan, 20 ribu = 6 bulan, 100 ribu = Pro 1 tahun, 500 ribu = Pro 2 tahun), pop-up harian, tips di loading screen, dan manajemen langganan di Profile

Catatan risiko untuk rencana itu:
- Membeli followers melanggar aturan TikTok dan Instagram dan bisa menekan jangkauan akun. Rencana sendiri sudah membatasinya kecil
- Utas buzzer yang ditulis seperti pengalaman pribadi sebaiknya diberi penanda iklan atau kerja sama. Selain lebih jujur, platform dan etika periklanan di Indonesia mengharapkannya

## 12. Panduan kerja kode di repo ini (ringkas dari AGENTS.md)

- Urutan awal sesi: baca `tasks/todo.md`, lalu `docs/`, lalu `tasks/plan.md`, baru kode
- Susun rencana dan minta persetujuan sebelum mengubah kode proyek apa pun
- Kerja hanya di branch `ai-development`. Jangan sentuh `main`, jangan jalankan Git destruktif
- Jangan ubah skema, RLS, atau migrasi dan jangan sentuh database produksi tanpa persetujuan
- Jangan baca atau tampilkan isi `.env*`
- Setelah implementasi jalankan `npm run build` dan `npm run lint`, lalu perbarui `tasks/todo.md` di sesi yang sama
- Tech stack: Next.js 16.2.10, React 19, TypeScript, Tailwind v4, Supabase, OpenRouter untuk AI (model Free dan berbayar berbeda), Midtrans, Polar, Resend, Vercel

## 13. Peta file penting

| Kebutuhan | File |
|---|---|
| Harga dan paket | `src/lib/plans.ts`, `src/app/pricing/page.tsx` |
| Kuota AI | `src/lib/quota.ts`, `supabase/migrations/0002, 0008, 0009, 0010` |
| Pembayaran | `src/lib/midtrans.ts`, `src/app/actions/payments.ts`, `src/app/api/midtrans/webhook/route.ts`, `src/lib/pass-settle.ts` |
| Landing | `src/app/page.tsx` |
| Fitur AI | `src/app/(app)/ai/page.tsx`, `src/components/JobFinderModal.tsx`, `src/lib/jobfind.ts`, `src/lib/ai.ts` |
| Strategi | `docs/MARKETING_PLAN.md`, `founder/*` |
| Status pekerjaan | `tasks/todo.md`, `tasks/plan*.md` |
