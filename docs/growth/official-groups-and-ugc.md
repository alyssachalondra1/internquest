# Grup Loker Resmi + Kampanye UGC

Dibuat 14 Des 2026. Semua sudah jalan di database produksi.

## 1. Grup Loker Resmi Sloe

Pemilik semua grup: `support@sloe.my.id`.

| Grup | Kode | Lowongan saat dibuat |
|---|---|---|
| Loker Resmi Sloe: Fakultas Teknik | `SLOEFT` | 114 |
| Loker Resmi Sloe: Ekonomi & Bisnis | `SLOEFEB` | 121 |
| Loker Resmi Sloe: Fakultas Hukum | `SLOEFH` | 91 |
| Loker Resmi Sloe: Magang | `SLOEMAGANG` | 98 |

- Grup Magang (dibuat 14 Des 2026 malam) berisi magang dan management trainee dari LinkedIn
  (`employmentType=internship`, kueri intern, magang, internship program, management trainee).
  `major_tags` per bidang: Teknik & IT, Bisnis & Keuangan, Marketing & Komunikasi, HR & Psikologi,
  Hukum, Desain & Kreatif, Semua Jurusan.
- Di halaman grup ada pencarian teks (posisi, perusahaan, lokasi, catatan) dan filter kota, di samping
  chip jurusan dan jenis perusahaan. Sengaja lebih sederhana dari Job Finder beta.
- Link undangan langsung: `https://sloe.my.id/groups?join=SLOEFT` (ganti kodenya). Kalau belum
  punya akun, link ini membawa ke daftar dulu, lalu kembali ke form gabung dengan kode terisi.
- Sumber: LinkedIn Jobs Indonesia (posting 30 hari terakhir, level entry sampai staf, tanpa
  senior/manager/head). Diambil lewat Monid (Apify `harvestapi/linkedin-job-search`), biaya
  sekitar US$0,57 untuk keempat tarikan.
- Tiap lowongan punya `major_tags` (mis. Teknik Sipil, Akuntansi) dan `company_type`
  (BUMN, MNC, Startup, Korporat Swasta, FMCG / Manufaktur, Konsultan, Pemerintah / NGO).
  Jenis perusahaan ditebak dari nama, industri, dan kantor pusat. Bisa saja keliru untuk
  beberapa baris.
- `expires_at` mengikuti masa tayang iklan di LinkedIn (umumnya 30 hari setelah tayang).
  Lowongan yang lewat masa tayangnya otomatis tidak muncul lagi, jadi jumlahnya turun pelan-pelan.
  **Segarkan tiap 1 sampai 2 minggu** (sekitar US$0,15 per grup). Grup Hukum paling cepat
  turun dari 100, jadi utamakan yang ini.
- Cara menyegarkan: minta Claude "segarkan grup resmi Sloe". Seed-nya idempoten (lowongan yang
  sama, dengan URL sama, tidak dimasukkan dua kali).

## 2. Kampanye UGC: posting soal Sloe, dapat Premium gratis

Meniru mekanisme Worthful (aplikasi keuangan Indonesia yang ramai di X, Desember 2026):
pengguna memposting pengalaman pakai aplikasi, lalu dapat masa Premium.

### Tingkat hadiah (sumber kebenaran: `public.ugc_tier_info()` di migrasi 0014)

| Views | Hadiah |
|---|---|
| 2.000+ | Sloe Plus 1 bulan |
| 20.000+ | Sloe Plus 6 bulan |
| 100.000+ | Sloe Pro 1 tahun |
| 500.000+ | Sloe Pro 2 tahun |

Naik tingkat = klaim lagi, dapat selisih harinya saja. Satu link hanya bisa diklaim sekali.
Satu klaim menunggu per akun, maksimal 3 pengajuan per hari.

### Alur pengguna
Profile → kartu "Posting soal Sloe, dapat Premium gratis" → pilih platform, tempel link,
isi jumlah views → Kirim klaim. Dashboard pengguna Free menampilkan satu baris ajakan ke kartu ini.

### Cara meninjau (admin, Supabase SQL Editor atau minta Claude)

```sql
-- Antrean klaim
select * from public.ugc_review_queue;

-- Setujui sesuai tingkat yang diklaim
select public.review_ugc_claim('<id klaim>', true);

-- Setujui tapi turunkan tingkatnya (views ternyata belum sampai)
select public.review_ugc_claim('<id klaim>', true, 'views_2k', 'Views 4.800 saat dicek');

-- Tolak
select public.review_ugc_claim('<id klaim>', false, null, 'Postingan sudah dihapus');
```

Cek sebelum menyetujui: postingan publik, benar menyebut Sloe, views di layar sesuai, bukan
akun bodong. `review_ugc_claim` tidak bisa dipanggil dari aplikasi (hak akses dicabut dari
`anon` dan `authenticated`), dan klaim yang sudah ditinjau tidak bisa memberi hadiah dua kali.

### Saran menjalankan kampanye
- Umumkan dari akun Sloe di X dan TikTok dengan satu postingan induk, lalu minta peserta
  **quote** atau duet postingan itu. Begitu cara Worthful: semua UGC mengarah ke satu postingan.
- Balas tiap postingan yang disetujui secara publik ("Sloe Plus 1 bulan sudah aktif buat kamu").
  Balasan publik ini yang membuat orang lain ikut.
- Sediakan akun demo atau data contoh supaya orang bisa merekam layar tanpa membuka lamaran
  pribadinya. Di Worthful, banyak peserta memakai mode demo karena malu menunjukkan isi aslinya.

## 3. Program Kreator Grup (dibayar rupiah)

Sejak 14 Des 2026 (migrasi 0015). Pemilik grup yang ramai dibayar rupiah, manual.

| Anggota aktif | Total per grup |
|---|---|
| 50 | Rp25.000 |
| 150 | Rp75.000 |
| 500 | Rp250.000 |

- Anggota aktif: bukan pemilik, sudah di grup minimal 3 hari, email terverifikasi, dan punya minimal 1 lowongan di tracker sendiri. Grup harus berumur 7 hari. Grup resmi Sloe tidak ikut.
- Grup Free maksimal 10 anggota, jadi grup yang mau dibayar praktis butuh Plus/Pro. Ini juga alasan upgrade.
- Satu klaim menunggu per grup. Naik tingkat hanya membayar selisih.
- Tinjau (SQL Editor): `select * from creator_reward_review_queue;` Kolom `members_signed_up_after_group` menunjukkan berapa anggota yang akunnya dibuat setelah grup dibuat. Kalau hampir semua, curigai akun palsu.
- Setujui: `select review_creator_reward_claim('<id>', true);` lalu email pemilik dari support@sloe.my.id untuk minta rekening/e-wallet (data ini TIDAK disimpan di DB). Setelah transfer: `select mark_creator_reward_paid('<id>', 'GoPay, 20 Des');`
- Tolak: `select review_creator_reward_claim('<id>', false, 'alasan');`
- Anggaran: pakai baris Budget di sheet. Rp500.000 cukup untuk sekitar 20 grup tingkat pertama.

