import { generateWithRetry } from "@/lib/ai"

/* AI Job Finder (BETA).
   Real listings only: the model is asked to search the live web (OpenRouter's
   web plugin) and every result is then checked for a trusted source and a live
   link before it is shown. A result is accepted when it sits on a trusted job
   portal / ATS, on the employer's own domain, or when the employer is on the
   curated list; anything else is dropped so junk stays out of the dashboard.
   Jobs reported without an official https link are dropped too. */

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

/* Places the user asked to see first. Not an allowlist: other sources are still
   accepted, they only rank below these. */
const PREFERRED_HOSTS = ["jobstreet.co.id", "id.jobstreet.com", "linkedin.com"]

/* Trusted listing platforms and ATS-hosted career pages. A job on one of these
   is accepted even when the employer is not on the curated list, because the
   platform or the ATS vouches for the employer. This is what widens the search
   past the curated names. */
const JOB_PORTALS = [
  "jobstreet.co.id", "id.jobstreet.com", "jobsdb.com", "linkedin.com", "glints.com",
  "kalibrr.com", "dealls.com", "indeed.com", "techinasia.com", "topkarir.com",
  "joblike.com", "karir.com", "loker.id", "jobdesk.id", "jobplanet.com", "glassdoor.com",
  "workable.com", "greenhouse.io", "lever.co", "smartrecruiters.com", "ashbyhq.com",
  "bamboohr.com", "recruitee.com", "workday.com", "myworkdayjobs.com", "icims.com",
  "successfactors.com", "taleo.net",
]

/* Words that are never a company's distinctive name, so they never match a host. */
const COMPANY_STOP_WORDS = new Set([
  "pt", "tbk", "group", "indonesia", "corp", "inc", "ltd", "limited", "company",
  "international", "national", "persero", "perseroda",
])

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

/* Reads the model's JSON even when it is wrapped in prose or CUT OFF by the
   output-token cap. Truncation used to drop a whole search: the parse threw and
   everything became empty. Now the complete objects are recovered. */
function parseJobs(text: string): Record<string, unknown>[] {
  let obj: unknown
  try {
    obj = JSON.parse(text)
  } catch {
    const brace = text.match(/\{[\s\S]*\}/)
    if (brace) {
      try {
        obj = JSON.parse(brace[0])
      } catch {
        obj = undefined
      }
    }
  }
  const jobs = (obj as { jobs?: unknown } | undefined)?.jobs
  if (Array.isArray(jobs)) return jobs as Record<string, unknown>[]
  return salvageJobObjects(text)
}

/* Pulls every complete {...} object out of the "jobs" array, so a response cut
   off mid-object still yields the objects that finished. */
function salvageJobObjects(text: string): Record<string, unknown>[] {
  const start = text.indexOf('"jobs"')
  const open = text.indexOf("[", start === -1 ? 0 : start)
  if (start === -1 || open === -1) return []
  const out: Record<string, unknown>[] = []
  let depth = 0
  let inStr = false
  let esc = false
  let objStart = -1
  for (let i = open + 1; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === "\\") esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === "{") {
      if (depth === 0) objStart = i
      depth++
    } else if (c === "}") {
      depth--
      if (depth === 0 && objStart !== -1) {
        try {
          out.push(JSON.parse(text.slice(objStart, i + 1)))
        } catch {
          // skip a malformed object, keep the rest
        }
        objStart = -1
      }
    } else if (c === "]" && depth === 0) break
  }
  return out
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

function hostMatches(host: string, list: string[]): boolean {
  return list.some((h) => host === h || host.endsWith("." + h))
}

/* A trusted listing platform or ATS page: the source vouches for the employer. */
function isTrustedPortal(host: string): boolean {
  return hostMatches(host, JOB_PORTALS)
}

/* A page on the employer's own domain (careers.tokopedia.com, tokopedia.com/jobs)
   is accepted even when the company is not on the curated list: the domain is
   the employer's own identity. */
function hostLooksLikeCompany(host: string, company: string): boolean {
  if (!host || !company) return false
  const bareHost = host.replace(/[^a-z0-9]/g, "")
  const words =
    company
      .toLowerCase()
      .match(/[a-z0-9]{3,}/g)
      ?.filter((w) => !COMPANY_STOP_WORDS.has(w)) ?? []
  return words.some((w) => bareHost.includes(w))
}

/* Accept when the source vouches for the employer (trusted portal / ATS), the
   link sits on the employer's own domain, or the employer is on the curated
   list. Everything else is dropped instead of shown. */
function isAcceptedSource(url: string, company: string, types: CompanyType[]): boolean {
  const host = hostOf(url)
  if (!host) return false
  if (isTrustedPortal(host)) return true
  if (hostLooksLikeCompany(host, company)) return true
  return isReputable(company, types)
}

function preferredRank(host: string): number {
  if (hostMatches(host, PREFERRED_HOSTS)) return 0
  if (hostMatches(host, JOB_PORTALS)) return 1
  return 2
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

  const prompt =
    "You are a job-search assistant for an Indonesian internship tracker. Search the web NOW and list openings that are OPEN AND ACCEPTING APPLICATIONS today.\n" +
    "SOURCES: search all of these and return whatever matches, not just the first one you find: LinkedIn (a LinkedIn Jobs listing, or an HR / recruiter's own hiring post); JobStreet (jobstreet.co.id / id.jobstreet.com); other reputable portals (Glints, Kalibrr, Dealls, Indeed, Tech in Asia, Jobplanet, Karir.com, Loker.id, TopKarir); and the employer's own career page or ATS page (Greenhouse, Lever, Workday, Workable). Never invent a listing or a link.\n" +
    "RULES:\n" +
    "- The link must be the real page for this specific opening and must start with https://.\n" +
    "- Include every real, currently-open opening that matches the criteria: well-known employers AND mid-size or smaller companies that publish an official opening. Skip staffing-agency spam, blog round-ups, and aggregator pages that do not point to one specific opening.\n" +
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

  const ai = await generateWithRetry(prompt, {
    tier,
    json: true,
    web: Math.max(filters.limit, 5),
    // A list of openings is long; the old 1600-token cap cut the JSON off and
    // threw the whole search away.
    maxTokens: Math.min(8000, 1400 + filters.limit * 380),
  })

  const raw = parseJobs(ai.text)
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
    if (!isAcceptedSource(url, company, types)) {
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
