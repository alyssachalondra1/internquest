# Implementation Plan — UGC Campaign, Subscription Management, Loading Tips (Sloe)

Repo: `internquest` (produk **Sloe**, sloe.my.id) · branch `ai-development`
Aturan: AGENTS.md §3 (Server Actions aman), §5 (ekonomi), §7 (plan-before-building), §8 (halaman publik).
Status: **PLAN — menunggu approval.** Belum ada file kode/migrasi yang diubah.

Terkait T6/T12/T13 (billing sudah ada: `passes`, `apply_paid_pass`, `plans.ts`, `payments.ts`).

---

## Fitur 2 — Kelola Langganan di Profile  (paling kecil, mulai di sini)

**Temuan penting:** langganan Sloe **prabayar & tidak berulang** (Midtrans QRIS tidak recurring;
Polar juga one-time product). Jadi **tidak ada auto-renew untuk dibatalkan** — tombol
"Cancel Subscription" standar SaaS tidak punya objek. Lihat Open Questions.

Yang sudah ada: `SubscriptionCard` (plan + "Masa berlaku s/d {tanggal}" + pop-up edukasi).
Yang kurang: tombol Beli/Upgrade di kartu, riwayat pembayaran, penanganan "berakhir".

- **2-1** `SubscriptionCard`: tambah tombol **Beli / Upgrade** (pakai `UpgradeButton` yang sudah
  ada → `createCheckout`/`createPolarCheckout`). Tampilkan state: Free→"Upgrade", Plus→"Upgrade ke Pro",
  Pro→"sudah paket tertinggi". (Perubahan 1 file.)
- **2-2** **Riwayat pembayaran**: baca tabel `passes` milik user (RLS select-own — verifikasi dulu),
  tampilkan order_id, plan, jumlah, status, tanggal. Komponen kecil `PaymentHistory.tsx`,
  di-render di halaman Profile. Tanpa migrasi baru.
- **2-3** **Penanganan berakhir** (pengganti cancel): blok jelas "Aktif sampai {tanggal}, tidak
  diperpanjang otomatis — perpanjang sendiri saat mendekati akhir." Tidak ada tombol palsu.
  *(Jika user tetap mau tombol cancel nyata → butuh keputusan, lihat Open Questions.)*

**Files:** `src/components/SubscriptionCard.tsx` (edit), `src/components/PaymentHistory.tsx` (baru),
`src/app/(app)/profile/page.tsx` (edit: fetch passes + render).
**Checkpoint:** `npm run build` hijau; render /profile sebagai Plus & Pro.

---

## Fitur 1 — Program Campaign UGC + Pop-up Harian

- **1-1 (DB, approval-gated)** Migrasi baru `supabase/migrations/0013_ugc_claims.sql`:
  - tabel `ugc_claims`: `id`, `user_id` (fk auth.users), `platform`, `post_url`, `claimed_tier`
    (enum text: `2k_plus_1m`/`20k_plus_6m`/`100k_pro_1y`/`500k_pro_2y`), `views_count`,
    `proof_url`, `status` (`pending`/`approved`/`rejected`, default `pending`),
    `reward_pass_id` (fk passes, null sampai disetujui), `created_at`, `reviewed_at`.
  - RLS: `insert` + `select` milik sendiri (`auth.uid() = user_id`); **tanpa** update/delete dari
    client. Approve/reject hanya via service role (dashboard Supabase / script).
  - Grant hadiah memakai jalur `passes` yang ada. Karena `apply_paid_pass` hanya memberi **1 bulan**,
    tambah RPC `grant_ugc_reward(p_claim_id)` **SECURITY DEFINER** yang memakai `auth.uid()`→ tidak,
    ini admin: dipanggil service-role, menulis `passes` (plan + durasi) lalu `apply_paid_pass`, dan
    set `reward_pass_id`. Idempoten via guard `reward_pass_id`.
  - **Claim the difference**: beberapa baris `ugc_claims` per `user_id` diizinkan (naik tier saat
    views naik); hadiah dihitung dari **selisih tier** (grant hanya kenaikan, bukan dobel). Server
    yang menentukan selisih dari tier tertinggi yang sudah `approved`.
- **1-2 (Server Action)** `submitUgcClaim` di `src/app/actions/ugc.ts` (`"use server"`): auth via
  `getUser()`, trim + whitelist kolom, set `user_id: user.id`, `status: 'pending'`. Validasi
  platform publik & URL http(s). Batas ringan anti-spam (mis. maks N submit/hari) — keputusan user.
- **1-3 (UI)** `UgcClaimModal.tsx` (client, pakai `iq-modal`): form platform, post_url, views, bukti.
  Titik masuk: tombol di kartu Profile + section di landing/dashboard.
- **1-4 (Pop-up harian)** `UgcPromoPrompt.tsx` (client) — **meniru pola `ReviewPrompt`** (frequency
  cap via localStorage, cek `pathname === "/dashboard"`): max 1×/hari (reset 00:00 WIB) + tombol
  **"Jangan tampilkan hari ini"**. Mount di `AppShell.tsx` (sebelah `<ReviewPrompt/>`).
- **1-5 (Lib)** `src/lib/ugc.ts`: satu sumber kebenaran tier (views→hadiah) + self-check dev-only,
  dipakai modal **dan** validasi server.

**Files:** `supabase/migrations/0013_ugc_claims.sql` (baru), `src/app/actions/ugc.ts` (baru),
`src/lib/ugc.ts` (baru), `src/components/UgcClaimModal.tsx` (baru),
`src/components/UgcPromoPrompt.tsx` (baru), `src/components/AppShell.tsx` (edit),
`src/app/(app)/profile/page.tsx` (edit: tombol klaim).

---

## Fitur 3 — Loading Screen: Mascot + Rotasi Tips

- **3-1** `src/lib/tips.ts` (baru): array tips Sloe (scan poster → kalender; cek CV Match sebelum
  kirim; Filter Jurusan di Grup Loker). Satu sumber teks.
- **3-2** `LoadingTips.tsx` (client, baru): rotasi tiap ~4 detik (`useState`/`useEffect`), fade halus.
- **3-3** `src/app/(app)/loading.tsx` (edit): sisipkan `<LoadingTips/>` di bawah `MascotLottie`
  (maskot & skeleton tetap).

**Files:** `src/lib/tips.ts` (baru), `src/components/LoadingTips.tsx` (baru),
`src/app/(app)/loading.tsx` (edit).

---

## Urutan & Checkpoint

Fase kode: **2 → 3 → 1** (2 tak butuh migrasi; 3 independen; 1 bergantung pada migrasi baru).
Fase data (approval terpisah): jalankan `0013_ugc_claims.sql` di Supabase SQL Editor.

- [ ] Checkpoint kode: `npm run build` hijau + `npm run lint` **tidak** melebihi baseline (85).
- [ ] Checkpoint data: cetak ringkasan migrasi → minta **yes** eksplisit → jalankan di Supabase.
  Sebelum migrasi dijalankan, Fitur 1 **dorman** tanpa error (query fallback ke non-ada = no-op).

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| RPC `grant_ugc_reward` dobel-grant | Tinggi | guard `reward_pass_id` + idempoten (pola T13) |
| Celah klaim palsu (views/bukti) | Sedang | approve manual (service role), user hanya insert pending |
| "Cancel" tanpa auto-renew → misleading | Sedang | ganti copy "tidak diperpanjang otomatis", bukan tombol palsu |
| RLS `passes` mungkin belum izinkan select-own | Sedang | verifikasi sebelum 2-2; jika tidak ada, tambah policy di migrasi |

## Open Questions (butuh keputusan user)

1. **Approve klaim UGC oleh siapa?** Tanpa admin UI: (a) manual via Supabase dashboard / script
   service-role, atau (b) bikin halaman admin kecil? Rekomendasi: (a) untuk sekarang.
2. **Cancel Subscription** — karena tidak ada auto-renew, mau: (a) cukup copy "tidak diperpanjang
   otomatis" (rekomendasi), atau (b) tetap bikin tombol yang menandai "berhenti di akhir periode"
   (secara teknis no-op)?
3. **Bahasa copy** landing/preview: Indonesia (sesuai draft campaign) atau tetap Inggris (landing kini)?
4. **Kuota anti-spam klaim** (mis. maks 3 submit/hari/akun)?
5. **Hadiah multi-bulan/tahun**: konfirmasi grant lewat `passes` + perpanjangan durasi (bukan hanya 1 bulan)?
