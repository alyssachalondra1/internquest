/* Tips dan trik memakai Sloe, ditampilkan saat menunggu (pindah halaman, AI
   bekerja). Isinya harus selalu benar terhadap fitur yang ada sekarang. */
export const SLOE_TIPS: string[] = [
  "Screenshot poster lowongan lalu tempel di Tambah lowongan. Sloe mengisi perusahaan, posisi, dan tanggal tutupnya.",
  "Pasang tanggal tutup di setiap lowongan. Yang tutup dalam 3 hari muncul paling atas di dashboard.",
  "Cek skor kecocokan CV sebelum kirim. Kata kunci yang kurang bisa langsung kamu tambahkan ke CV.",
  "Unggah CV sekali di Profile. Skor kecocokan, surat lamaran, dan email HR semuanya membaca CV itu.",
  "Gabung grup loker resmi dengan kode SLOEFT, SLOEFEB, atau SLOEFH di menu Grup.",
  "Di grup, filter lowongan per jurusan dan jenis perusahaan sebelum menyimpannya ke tracker.",
  "Ubah status lamaran ke Terkirim setelah melamar. XP-nya masuk dan streak-mu terjaga.",
  "Buka Sloe setiap hari untuk menjaga streak. Lencana 7 Day Streak menunggumu.",
  "Akun Free dapat 3 aksi AI per hari, terisi lagi pukul 00.00 WIB. Pakai untuk lowongan yang paling kamu incar.",
  "Posting pengalamanmu pakai Sloe di TikTok, IG, atau X. Tembus 2.000 views, klaim Sloe Plus 1 bulan di Profile.",
  "Buat grup bersama teman sejurusan dan bagikan kodenya. Lowongan yang satu temukan, semua bisa simpan.",
  "Centang checklist dokumen di tiap lamaran supaya tidak ada berkas yang tertinggal saat mengirim.",
  "Draf surat lamaran dari Sloe adalah titik awal. Tambahkan satu cerita nyata darimu supaya terasa personal.",
]

/** Urutan acak yang stabil per sesi, supaya tips tidak selalu mulai dari yang sama. */
export function tipStart(): number {
  return Math.floor(Math.random() * SLOE_TIPS.length)
}
