/* Tag & filter lowongan grup bersama. Satu sumber kebenaran: opsi chip, ukuran
   batch, dan aturan pencocokan dipakai bersama oleh UI dan (nanti) importer seed.
   Jangan duplikasi logika ini di komponen. */

export const ALL_MAJORS = "Semua Jurusan"
export const ALL_COMPANIES = "Semua Perusahaan"

/* Taksonomi jenis perusahaan untuk kampanye 10 grup resmi. */
export const COMPANY_TYPE_OPTIONS = [
  "BUMN",
  "Multinasional (MNC)",
  "Startup",
  "Korporat Swasta",
  "FMCG / Manufaktur",
  "Konsultan",
  "Pemerintah / NGO",
] as const

/* 15-20 kartu per batch: 100+ kartu per grup tidak boleh dirender sekaligus. */
export const PAGE_SIZE = 18

export type TaggedJob = { major_tags?: string[] | null; company_type?: string | null }

/* Selalu mengembalikan daftar tidak kosong: lowongan tanpa tag dianggap terbuka
   untuk semua jurusan, bukan tanpa jurusan. */
export function normalizeMajors(tags: unknown): string[] {
  const list = Array.isArray(tags) ? tags : []
  const clean = list.map((t) => String(t).trim()).filter(Boolean)
  return clean.length > 0 ? Array.from(new Set(clean)) : [ALL_MAJORS]
}

/* Input manual: "Teknik Industri, Teknik Mesin" -> array. Kosong -> Semua Jurusan. */
export function parseMajorInput(raw: string): string[] {
  return normalizeMajors(String(raw ?? "").split(","))
}

export function majorOptionsOf(jobs: TaggedJob[], cap = 14): string[] {
  const set = new Set<string>()
  for (const j of jobs) {
    for (const t of normalizeMajors(j.major_tags)) if (t !== ALL_MAJORS) set.add(t)
  }
  const rest = Array.from(set).sort((a, b) => a.localeCompare(b, "id")).slice(0, cap)
  return [ALL_MAJORS, ...rest]
}

export function companyOptionsOf(jobs: TaggedJob[], cap = 10): string[] {
  const set = new Set<string>()
  for (const j of jobs) {
    const t = (j.company_type ?? "").trim()
    if (t) set.add(t)
  }
  const rest = Array.from(set).sort((a, b) => a.localeCompare(b, "id")).slice(0, cap)
  return [ALL_COMPANIES, ...rest]
}

/* Aturan pencocokan:
   - Tag "Semua Jurusan" pada sebuah lowongan berarti terbuka untuk prodi apa pun,
     jadi ia cocok dengan filter jurusan mana pun. Selain itu harus cocok persis.
   - Jenis perusahaan harus cocok persis. */
export function matchesFilters(job: TaggedJob, major: string, company: string): boolean {
  if (major !== ALL_MAJORS) {
    const tags = normalizeMajors(job.major_tags)
    if (!tags.includes(major) && !tags.includes(ALL_MAJORS)) return false
  }
  if (company !== ALL_COMPANIES && (job.company_type ?? "").trim() !== company) return false
  return true
}

/* Self-check dev-only. Ini logika yang mudah salah dan tidak punya UI untuk
   mengujinya, jadi ia memeriksa dirinya sendiri di luar production.
   (Pola sama dengan self-check `plans.ts`.) */
if (process.env.NODE_ENV !== "production") {
  const terbuka = { major_tags: ["Semua Jurusan"], company_type: "BUMN" }
  const khusus = { major_tags: ["Teknik Industri", "Teknik Mesin"], company_type: "Startup" }
  const bocor = { major_tags: null, company_type: null }
  const cases: Array<[TaggedJob, string, string, boolean, string]> = [
    [terbuka, ALL_MAJORS, ALL_COMPANIES, true, "tanpa filter selalu lolos"],
    [terbuka, "Teknik Sipil", ALL_COMPANIES, true, "Semua Jurusan cocok filter apa pun"],
    [khusus, "Teknik Mesin", ALL_COMPANIES, true, "tag jurusan cocok persis"],
    [khusus, "Teknik Sipil", ALL_COMPANIES, false, "jurusan lain ditolak"],
    [khusus, ALL_MAJORS, "Startup", true, "filter perusahaan saja"],
    [khusus, ALL_MAJORS, "BUMN", false, "perusahaan beda ditolak"],
    [khusus, "Teknik Mesin", "BUMN", false, "AND: satu gagal = gagal"],
    [bocor, ALL_MAJORS, ALL_COMPANIES, true, "tag kosong aman"],
    [bocor, "Psikologi", ALL_COMPANIES, true, "tag kosong = terbuka"],
  ]
  for (const [job, major, company, want, why] of cases) {
    if (matchesFilters(job, major, company) !== want) {
      throw new Error(`group-tags self-check gagal: ${why}`)
    }
  }
}
