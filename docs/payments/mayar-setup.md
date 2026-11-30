# Mayar — pembayaran Indonesia (Rupiah)

Mayar menggantikan Midtrans sejak 26 Nov 2026, langsung di mode produksi. Dipakai untuk semua pembelian
Rupiah: Plus Rp19.900, Pro Rp39.900, dan top-up Rp10.000. Pembayaran Dolar AS tetap lewat Polar.

## Kenapa API v2, bukan v1

Dokumentasi v1 memuat peringatan: **Mayar Headless API v1 sudah usang sejak 1 Oktober 2026.** Jadi kode
ini memakai v2:

| | URL |
|---|---|
| Produksi | `https://api.mayar.id/hl/v2` |
| Sandbox | `https://api.mayar.io/hl/v2` |

Endpoint yang dipakai:

- `POST /invoices/create` — membuat tagihan dan mengembalikan `data.link` (halaman pembayaran Mayar).
- `GET /invoices/{id}` — membaca status tagihan langsung dari Mayar.

## Variabel lingkungan

```
MAYAR_ENVIRONMENT=production
MAYAR_API_KEY=...            # https://web.mayar.id/api-keys — pilih "Read & Write"
MAYAR_WEBHOOK_SECRET=...     # bebas, acak, panjang (mis. openssl rand -hex 24)
```

Kunci API harus bertipe **Read & Write**: tipe Read Only hanya bisa GET, sedangkan kita membuat invoice
(POST). Keduanya server-only dan tidak boleh ada di bundel klien.

## URL webhook yang ditempel di dashboard Mayar

```
https://sloe.my.id/api/mayar/webhook?token=<MAYAR_WEBHOOK_SECRET>
```

Dashboard Mayar → **Integration → Webhook → URL Webhook**, lalu klik Save dan Test.

Kenapa pakai `token` di URL: Mayar tidak menandatangani webhook-nya, jadi tidak ada header tanda tangan
yang bisa diverifikasi seperti Midtrans atau Polar. Satu-satunya cara memastikan kiriman itu benar dari
Mayar adalah rahasia yang hanya diketahui kita dan Mayar — yaitu URL ini. Kalau `MAYAR_WEBHOOK_SECRET`
tidak diisi, endpoint berjalan tanpa pemeriksaan URL (tidak disarankan).

## Alur pembayaran

1. Pengguna menekan tombol Upgrade (Plus/Pro/top-up) di halaman harga saat mata uangnya Rupiah.
2. Server Action `createMayarCheckout` menulis baris `passes` lebih dulu (`pending`, `payment_type='mayar'`),
   lalu membuat invoice Mayar dengan `extraData: { order_id, user_id }`.
3. ID invoice Mayar disimpan di kolom `passes.midtrans_id` (nama kolomnya historis; `payment_type`
   yang menentukan providernya). Invoice dikirim dengan masa berlaku 24 jam.
4. Browser diarahkan ke `data.link` — halaman pembayaran Mayar (QRIS, VA BNI/BRI/Mandiri/CIMB/Permata/BJB/BSI,
   e-wallet GoPay/ShopeePay/DANA/LinkAja, atau Alfamart).
5. Setelah lunas, Mayar mengirim `payment.received` ke webhook.

## Kenapa webhook membaca ulang invoice ke Mayar

Contoh payload resmi di dokumentasi Mayar memuat **`amount: 0`**, jadi jumlah di badan webhook tidak bisa
dipercaya. Karena itu webhook hanya memakai badan itu untuk mencari baris `passes`, lalu membaca ulang
invoice lewat `GET /invoices/{id}` dan memberi akses **hanya** kalau Mayar sendiri menjawab
`status: "paid"`.

**Jumlah uang sengaja tidak dibandingkan dengan harga daftar.** Kode diskon membuat nilai akhir lebih
kecil — kode 100% membuatnya Rp0 — sementara pass yang dibuat tetap pass yang sama. Yang penting: tagihan
itu milik kita (dicocokkan lewat ID invoice/`extraData`), dan Mayar yang menyatakan lunas. Kalau nilai
bayarnya di bawah harga daftar, selisihnya dicatat di log supaya pass gratis tidak pernah tak terlihat.

Baris `passes` lalu diubah ke `paid` dan RPC `apply_paid_pass` memberi paket beserta gems — jalur yang
sama dengan Polar, jadi logika kuota tidak diduplikasi. Kalau invoice belum lunas, webhook menjawab 200
dengan "not paid yet" supaya Mayar boleh mencoba lagi nanti.

## Catatan

- Kolom `passes.midtrans_id` menyimpan ID transaksi dari provider mana pun (Mayar, Polar, dulu Midtrans).
- Nomor telepon pembeli belum dikumpulkan aplikasi, jadi invoice memakai nomor placeholder. Ganti dengan
  nomor asli begitu profil menyimpannya.
- Event lain (`payment.reminder`, `shipper.status`, `membership.*`) dijawab 200 dan diabaikan.
