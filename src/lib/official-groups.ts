/* Grup loker resmi Sloe (pemilik support@sloe.my.id). Kodenya dipakai di landing,
   materi promosi, dan link undangan /groups?join=KODE. Isi lowongannya ada di
   database (group_internships) dan disegarkan berkala; lihat
   docs/growth/official-groups-and-ugc.md. */
export const OFFICIAL_GROUPS = [
  { code: "SLOEFT", name: "Fakultas Teknik", majors: "Sipil, mesin, elektro, industri, kimia" },
  { code: "SLOEFEB", name: "Ekonomi & Bisnis", majors: "Akuntansi, pajak, audit, finance, bisdev" },
  { code: "SLOEFH", name: "Fakultas Hukum", majors: "Legal, compliance, kontrak, corporate secretary" },
] as const

export function groupJoinPath(code: string): string {
  return "/groups?join=" + encodeURIComponent(code)
}
