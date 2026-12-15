# Sloe demo video (aset screen record)

Alat untuk merekam UI asli Sloe per fitur, lalu menaruhnya di mockup HP dan laptop. Hasilnya aset mentah tanpa narasi, musik, atau teks, supaya bisa dipakai ulang di video apa pun.

## Sekali saja: pasang

Jalankan di folder ini (`marketing/demo-video`):

```
npm run setup
```

Perintah ini memasang Playwright, Remotion, dan Chromium untuk merekam. Butuh Node 20 atau lebih baru.

Lalu pastikan ada file `.env` atau `demo.secret` di folder ini (format sama, contohnya `.env.example`). Isinya akun demo dan alamat web. Keduanya tidak ikut ke Git.

## Alur kerja

1. **Rekam** UI asli di sloe.my.id dengan akun demo:
   ```
   npm run capture                        semua fitur, HP dan laptop
   npm run capture -- --only groups       satu fitur
   npm run capture -- --only poster,match --device phone
   npm run capture -- --headed            lihat browsernya saat merekam
   ```
   Sebelum tiap klip, data akun demo dikembalikan ke kondisi awal (`npm run demo:reset`), jadi tiap rekaman mulai dari data yang sama. Hasil rekaman masuk ke `public/footage/<fitur>/phone.mp4` dan `laptop.mp4`.

2. **Lihat dan atur** di Remotion Studio:
   ```
   npm run studio
   ```
   Tiap fitur punya tiga komposisi: `Combo-<fitur>`, `Phone-<fitur>`, `Laptop-<fitur>`. Di panel props bisa ganti latar (`pastel`, `transparent`, `white`, `dark`), matikan efek tap (`pointer`), atau matikan animasi masuk (`intro`).

3. **Render** jadi file:
   ```
   npm run render:all
   npm run render -- --only groups,poster
   npm run render -- --only groups --bg dark
   npm run render -- --only groups --variants combo
   npm run render -- --only groups --concurrency 1     kalau laptop kehabisan RAM
   ```

Kalau render gagal dengan pesan `No frame found at position`, jalankan `npm run fix-footage` lalu render lagi. Ini memperbaiki rekaman lama tanpa perlu merekam ulang.

## Hasil per fitur (`out/<fitur>/`)

| File | Ukuran | Kegunaan |
|---|---|---|
| `combo-9x16.mp4` | 1080×1920 | Laptop dan HP di latar pastel. Siap untuk TikTok, Reels, Shorts |
| `phone-alpha.mov` | 1080×1920 | HP saja, latar transparan (ProRes 4444). Tempel di video lain |
| `laptop-alpha.mov` | 1920×1280 | Laptop saja, latar transparan (ProRes 4444) |
| `raw-phone.mp4` | 1180×2556 | Rekaman layar HP tanpa bingkai |
| `raw-laptop.mp4` | 3024×1964 | Rekaman layar laptop tanpa bingkai |

File `.mov` tetap transparan di CapCut desktop, Premiere, DaVinci Resolve, dan Final Cut. Ukurannya besar karena kualitas tinggi, simpan di luar Git.

Di `combo-9x16.mp4`, bagian atas (kira-kira 250 px) dan bawah (mulai 1520 px) sengaja dikosongkan untuk teks dan tombol TikTok nanti.

## Daftar fitur

| Id | Isi klip |
|---|---|
| `poster` | Unggah poster lowongan, AI mengisi detail, simpan |
| `status` | Ubah status lamaran sampai dapat offer |
| `calendar` | Kalender deadline dan jadwal |
| `match` | Cek kecocokan CV dengan lowongan dan tips |
| `writer` | AI menulis cover letter |
| `finder` | AI mencari lowongan sesuai jurusan |
| `groups` | Grup lowongan, cari, filter kota, simpan ke tracker |
| `achievements` | Level, XP, dan badge |
| `campaign` | Kampanye UGC dan Creator Program |

Bagian yang menunggu AI diputar 8× lebih cepat supaya klip tidak membosankan.

## Catatan

- Klip `poster`, `match`, `writer`, dan `finder` memakai kredit AI akun demo (plan Pro) di server produksi.
- Semua data di akun demo adalah contoh fiktif. Akun ini tidak dihitung di metrik.
- Kalau satu klip gagal, tangkapan layar saat gagal disimpan di `out/capture-errors/`. Biasanya karena teks atau tombol di aplikasi berubah. Penanda tombolnya ada di `capture/scenes/<fitur>.ts`.
- Bingkai HP dan laptop digambar sendiri, tanpa logo merek.
- Langkah tiap klip ada di `capture/scenes/`. Untuk menambah fitur baru: tambah id di `src/features.ts`, buat file adegan, daftarkan di `capture/scenes/index.ts`.
