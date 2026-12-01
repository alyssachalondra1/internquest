import { generateWithRetry } from "@/lib/ai"

/* AI Job Finder (BETA).
   Real listings only: the model is asked to search the live web (OpenRouter's
   web plugin) and every result is then checked against a curated list of
   reputable companies. Anything whose company is not on that list is dropped
   rather than shown, which is what keeps junk out of the dashboard. Jobs the
   model reports without an official link are dropped too. */

export const COMPANY_TYPES = [
  "Multinational",
  "FMCG",
  "Oil & Gas",
  "Logistik",
  "BUMN",
  "Startup",
  "Konsultan",
  "Keuangan",
  "Manufaktur",
  "Teknologi",
] as const
export type CompanyType = (typeof COMPANY_TYPES)[number]

export const LEVELS = ["Magang", "Entry", "Mid", "Senior"] as const
export type Level = (typeof LEVELS)[number]

export const FIELDS = [
  "Semua bidang",
  "Marketing",
  "Finance & Accounting",
  "Human Resources",
  "Operations & Supply Chain",
  "Data & Analytics",
  "Software Engineering",
  "Product & Design",
  "Sales & Business Development",
  "Legal & Compliance",
  "Engineering (Teknik)",
  "Lainnya",
] as const

/* Places the user asked to see first. Not an allowlist: other official sources
   are still accepted, they only rank below these. */
const PREFERRED_HOSTS = ["jobstreet.co.id", "id.jobstreet.com", "linkedin.com"]

/* Curated so "reputable company" is a check the code makes, not a promise the
   model makes about itself. Names are matched case-insensitively as substrings,
   so "PT Unilever Indonesia Tbk" matches "unilever". */
export const REPUTABLE: Record<CompanyType, string[]> = {
  Multinational: [
    "unilever", "nestle", "nestlé", "procter", "p&g", "coca-cola", "cocacola", "pepsico", "johnson",
    "l'oreal", "loreal", "danone", "mondelez", "colgate", "kimberly", "schneider", "siemens", "mars",
  ],
  FMCG: [
    "indofood", "mayora", "garudafood", "wing", "kalbe", "ultrajaya", "ultra jaya", "sinar mas", "wilmar",
    "orang tua", "nutrifood", "tempo scan", "indofarma", "sogood", "abc", "campina", "cimory",
  ],
  "Oil & Gas": [
    "pertamina", "medco", "perusahaan gas", "pgn", "halliburton", "baker hughes", "schlumberger", "slb",
    "totalenergies", "chevron", "exxon", "petronas", "repsol", "eni", "saka", "phe", "pertamina hulu",
  ],
  Logistik: [
    "dhl", "maersk", "fedex", "ups", "jne", "j&t", "sicepat", "pos indonesia", "anteraja", "ninja",
    "kuehne", "db schenker", "samudera", "tps", "lorena", "wira logistics", "nusantara", "mtrans",
  ],
  BUMN: [
    "telkom", "pln", "pertamina", "pupuk", "krakatau", "biofarma", "kimia farma", "perumnas", "bulog",
    "antam", "pelindo", "angkasa pura", "kai", "kereta api", "bank mandiri", "bri", "bni", "pelni",
    "sarinah", "danareksa", "bahana", "injourney", "waskita", "hutama karya", "wijaya karya", "pp ",
    "pegadaian", "taspen", "pos indonesia", "peruri", "pindad", "len industri", "indonesia power",
  ],
  Startup: [
    "goto", "gojek", "tokopedia", "traveloka", "bukalapak", "grab", "shopee", "lazada", "halodoc",
    "xendit", "ruangguru", "kopi kenangan", "blibli", "tiket.com", "investree", "sirclo", "efishery",
    "amartha", "kredivo", "cermati", "zenius", "kitabisa", "pinhome", "mobilkamu", "sayurbox",
  ],
  Konsultan: [
    "mckinsey", "boston consulting", "bcg", "bain", "deloitte", "pwc", "pricewaterhouse", "kpmg",
    "ernst", "ey ", "accenture", "kearney", "oliver wyman", "roland berger", "strategy&", "grant thornton",
    "bdo", "crowe", "mazars", "daya dimensi", "jakarta consulting",
  ],
  Keuangan: [
    "bank central asia", "bca", "mandiri", "bri", "bni", "cimb", "maybank", "ocbc", "uob", "hsbc",
    "citibank", "standard chartered", "dbs", "danamon", "panin", "btpn", "manulife", "prudential",
    "allianz", "axa", "sun life", "securities", "trimegah", "mirae", "schroders", "amundi", "ajaib",
    "bibit", "stockbit", "fuse", "qoala",
  ],
  Manufaktur: [
    "astra", "toyota", "honda", "suzuki", "mitsubishi", "daihatsu", "hyundai", "wuling", "sgmw",
    "semen indonesia", "holcim", "toto", "panasonic", "sharp", "lg", "samsung", "chandra asri",
    "indah kiat", "april", "sinar mas", "pan brothers", "panjiva", "gudang garam", "djarum", "hm sampoerna",
    "mayora", "kalbe", "charoen", "sasa", "indah", "pupuk",
  ],
  Teknologi: [
    "google", "microsoft", "amazon", "aws", "meta", "facebook", "apple", "oracle", "sap", "ibm", "cisco",
    "intel", "dell", "hp", "lenovo", "samsung", "xiaomi", "oppo", "vivo", "huawei", "ericsson", "nokia",
    "salesforce", "adobe", "zoom", "telkomsigma", "lintasarta", "metrodata", "biznet", "telkom",
  ],
}

export type FindFilters = {
  companyTypes: CompanyType[]
  level: string
  /* Both optional and independent: major only, field only, or both together. */
  major: string
  field: string
  placement: string
  limit: number
}

export type FoundJob = {
  company: string
  role: string
  level: string
  location: string
  companyType: string
  url: string
  source: string
  /* "jurusan" when the ad names the major, "relevan" when it is a role a
     graduate of that major can take even though the ad does not name it. */
  matchType: "jurusan" | "relevan" | ""
  description: string
  qualifications: string
  hrContact: string
  verified: boolean
  verifyNote: string
}

export type FindResult = {
  jobs: FoundJob[]
  dropped: { dead: number; unreputable: number; malformed: number }
  model: string
  promptTokens: number
  completionTokens: number
}

function isReputable(company: string, types: CompanyType[]): boolean {
  const name = company.toLowerCase()
  const pool = types.length > 0 ? types : COMPANY_TYPES
  return pool.some((t) => (REPUTABLE[t] ?? []).some((known) => name.includes(known)))
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}

function preferredRank(host: string): number {
  return PREFERRED_HOSTS.some((h) => host === h || host.endsWith("." + h)) ? 0 : 1
}

/* Wording that means the ad is over. Checked against the fetched page. */
const CLOSED_MARKERS = [
  "no longer accepting applications",
  "this job is closed",
  "job has been closed",
  "vacancy closed",
  "position has been filled",
  "lowongan sudah ditutup",
  "lowongan telah ditutup",
  "lowongan ini sudah tidak tersedia",
  "sudah tidak menerima lamaran",
  "rekrutmen ditutup",
]

export type LinkCheck = { ok: boolean; verified: boolean; note: string }

/**
 * Opens the link the way a browser would. 404/410 and closed-vacancy wording
 * mean the opening is gone. A site that refuses automated checks (401/403/429)
 * is reported as unverified rather than dead, and the UI says so instead of
 * pretending the page was checked.
 */
export async function checkLink(url: string): Promise<LinkCheck> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "id-ID,id;q=0.9,en;q=0.8",
      },
      cache: "no-store",
    })
    if (res.status === 404 || res.status === 410) return { ok: false, verified: true, note: `HTTP ${res.status}` }
    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return { ok: true, verified: false, note: `situs memblokir pemeriksaan otomatis (HTTP ${res.status})` }
    }
    if (res.status >= 400) return { ok: false, verified: true, note: `HTTP ${res.status}` }

    const html = (await res.text()).slice(0, 120000).toLowerCase()
    const hit = CLOSED_MARKERS.find((m) => html.includes(m))
    if (hit) return { ok: false, verified: true, note: "halaman menyatakan lowongan sudah ditutup" }
    return { ok: true, verified: true, note: "terbuka dan masih menerima lamaran" }
  } catch {
    return { ok: true, verified: false, note: "tidak bisa diperiksa dari server" }
  } finally {
    clearTimeout(timer)
  }
}

/** Searches the live web, verifies every link, and returns only vetted openings. */
export async function findJobs(filters: FindFilters, tier: string): Promise<FindResult> {
  const types = filters.companyTypes.length > 0 ? filters.companyTypes : [...COMPANY_TYPES]
  const major = filters.major.trim()
  const field = filters.field === "Semua bidang" ? "" : filters.field.trim()

  // Nothing to search on: refuse rather than ask the model to guess.
  if (!major && !field) {
    return {
      jobs: [],
      dropped: { dead: 0, unreputable: 0, malformed: 0 },
      model: "",
      promptTokens: 0,
      completionTokens: 0,
    }
  }

  const prompt =
    "You are a job-search assistant for an Indonesian internship tracker. Search the web NOW and list openings that are OPEN AND ACCEPTING APPLICATIONS today.\n" +
    "SOURCES: prefer JobStreet (jobstreet.co.id) and LinkedIn (linkedin.com: either a LinkedIn Jobs listing, or an HR/recruiter's own hiring post). Use the employer's own careers page when neither has it. Never invent a listing or a link.\n" +
    "RULES:\n" +
    "- The link must be the real page for this specific opening and must start with https://.\n" +
    "- Only well-known, reputable employers (listed companies, multinationals, state-owned enterprises, established startups, established consultancies). Skip staffing agencies, blogs and aggregator spam.\n" +
    "- Company types wanted: " + types.join(", ") + ".\n" +
    "- Level: " + filters.level + ".\n" +
    (major
      ? "- MAJOR (jurusan): " + major + ". Return BOTH kinds:\n" +
        "  (a) matchType \"jurusan\": ads that name this major or a closely related one.\n" +
        "  (b) matchType \"relevan\": roles a graduate of this major can genuinely fill even though the ad does not name the major.\n"
      : "") +
    (field ? "- Field / role: " + field + ".\n" : "") +
    (filters.placement ? "- Placement: " + filters.placement + ".\n" : "- Placement: anywhere in Indonesia.\n") +
    "- For each result also copy what the ad actually says, briefly: a 1 to 2 sentence description summary, a 1 to 2 sentence qualifications summary, and the HR email or recruiter contact shown on the ad or post (empty string if none is shown). Do not invent contacts.\n" +
    "- At most " + filters.limit + " results. Fewer is fine. If nothing matches, return an empty list rather than padding it.\n" +
    "Return ONLY a JSON object, no commentary, in exactly this shape:\n" +
    '{"jobs":[{"company":"legal company name","role":"position title","level":"Magang|Entry|Mid|Senior","location":"City, country","companyType":"one of the requested types","matchType":"jurusan|relevan|","url":"https://...","description":"...","qualifications":"...","hrContact":""}]}'

  const ai = await generateWithRetry(prompt, { tier, json: true, web: Math.max(filters.limit, 5) })

  let parsed: { jobs?: unknown } = {}
  try {
    parsed = JSON.parse(ai.text)
  } catch {
    // Some models wrap the JSON in prose or code fences; take the outer object.
    const match = ai.text.match(/\{[\s\S]*\}/)
    if (match) {
      try {
        parsed = JSON.parse(match[0])
      } catch {
        parsed = {}
      }
    }
  }

  const raw = Array.isArray(parsed?.jobs) ? (parsed.jobs as Record<string, unknown>[]) : []
  const dropped = { dead: 0, unreputable: 0, malformed: 0 }
  const candidates: FoundJob[] = []

  for (const item of raw) {
    const company = String(item?.company ?? "").trim()
    const role = String(item?.role ?? "").trim()
    const url = String(item?.url ?? "").trim()
    if (!company || !role || !url.startsWith("https://") || !hostOf(url)) {
      dropped.malformed++
      continue
    }
    if (!isReputable(company, types)) {
      dropped.unreputable++
      continue
    }
    candidates.push({
      company,
      role,
      level: String(item?.level ?? filters.level),
      location: String(item?.location ?? filters.placement ?? "Indonesia"),
      companyType: String(item?.companyType ?? types[0]),
      url,
      source: hostOf(url),
      matchType: String(item?.matchType ?? "") === "jurusan" ? "jurusan" : major ? "relevan" : "",
      description: String(item?.description ?? "").trim(),
      qualifications: String(item?.qualifications ?? "").trim(),
      hrContact: String(item?.hrContact ?? "").trim(),
      verified: false,
      verifyNote: "",
    })
  }

  /* JobStreet and LinkedIn first: that order decides which links get verified
     when there are more candidates than the limit allows. */
  candidates.sort((a, b) => preferredRank(a.source) - preferredRank(b.source))

  const kept: FoundJob[] = []
  for (const job of candidates) {
    if (kept.length >= filters.limit) break
    const check = await checkLink(job.url)
    if (!check.ok) {
      dropped.dead++
      continue
    }
    kept.push({ ...job, verified: check.verified, verifyNote: check.note })
  }

  kept.sort((a, b) => preferredRank(a.source) - preferredRank(b.source))

  return { jobs: kept, dropped, model: ai.model, promptTokens: ai.promptTokens, completionTokens: ai.completionTokens }
}

/** Free may look at 5 results per search; paid plans up to 20. */
export function resultLimitFor(plan: string, asked: number): number {
  const cap = plan === "free" ? 5 : 20
  return Math.max(1, Math.min(asked || cap, cap))
}

/** The notes block written into the dashboard, so the AI writer has everything:
 *  what the ad asks for, where it came from, and who to contact. */
export function buildNotes(job: FoundJob): string {
  const lines = [
    `Sumber: ${job.url} (${job.source})`,
    `Tipe perusahaan: ${job.companyType}` +
      (job.matchType ? ` · ${job.matchType === "jurusan" ? "menyebut jurusan" : "relevan dengan jurusan"}` : ""),
    `Tingkat: ${job.level} · Penempatan: ${job.location}`,
  ]
  if (job.description) lines.push("", `Deskripsi pekerjaan: ${job.description}`)
  if (job.qualifications) lines.push("", `Kualifikasi: ${job.qualifications}`)
  lines.push("", `Kontak HR / perekrut: ${job.hrContact || "tidak dicantumkan pada lowongan"}`)
  lines.push("", "Ditemukan oleh Sloe Job Finder. Pastikan lowongan masih aktif sebelum melamar.")
  return lines.join("\n")
}
