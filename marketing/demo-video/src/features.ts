/* One entry per feature clip. Shared by the capture scripts and the Remotion project.
   The id names the footage folder (public/footage/<id>/) and the compositions
   (Combo-<id>, Phone-<id>, Laptop-<id>). */
export type FeatureId =
  | "poster"
  | "status"
  | "calendar"
  | "match"
  | "writer"
  | "finder"
  | "groups"
  | "achievements"
  | "campaign"

export const FEATURES: { id: FeatureId; title: string; summary: string }[] = [
  { id: "poster", title: "Screenshot poster jadi lamaran", summary: "Unggah poster lowongan, AI membaca perusahaan, posisi, dan tanggal tutup, lalu tersimpan di daftar." },
  { id: "status", title: "Daftar lamaran dan status", summary: "Lihat semua lamaran per tahap, buka satu lamaran, naikkan statusnya, dapat XP." },
  { id: "calendar", title: "Kalender dan pengingat tenggat", summary: "Semua tanggal lowongan tersusun otomatis di kalender, tenggat terdekat di atas." },
  { id: "match", title: "Skor kecocokan CV", summary: "Bandingkan CV dengan satu lowongan, dapat skor dan saran perbaikan." },
  { id: "writer", title: "AI Writer", summary: "Buat surat lamaran dari CV dan lowongan, lalu salin atau simpan." },
  { id: "finder", title: "Cari Lowongan (beta)", summary: "Cari lowongan yang masih buka dari web, pilih, lalu tambahkan ke daftar." },
  { id: "groups", title: "Grup loker resmi", summary: "Masuk grup resmi, cari dan saring per kota atau jurusan, simpan ke tracker." },
  { id: "achievements", title: "Pencapaian dan streak", summary: "Level, XP, streak harian, dan lencana yang terbuka." },
  { id: "campaign", title: "Kampanye kreator", summary: "Posting soal Sloe dapat Premium, dan Program Kreator Grup dibayar rupiah." },
]

export type DeviceId = "phone" | "laptop"

/* CSS viewport and pixel ratio used while recording. The footage is viewport * dpr. */
export const DEVICES: Record<DeviceId, { width: number; height: number; dpr: number }> = {
  phone: { width: 393, height: 852, dpr: 3 }, // iPhone 16 / 17 class
  laptop: { width: 1512, height: 982, dpr: 2 }, // 14 inch laptop class
}

/* What the capture writes next to each video (public/footage/<id>/<device>.json). */
export type FootageMeta = {
  feature: FeatureId
  device: DeviceId
  fps: number
  width: number
  height: number
  durationSec: number
  viewport: { width: number; height: number; dpr: number }
  /* Pointer events in output seconds and CSS pixels of the viewport. */
  events: { t: number; kind: "tap" | "click" | "move"; x: number; y: number }[]
  recordedAt: string
}
