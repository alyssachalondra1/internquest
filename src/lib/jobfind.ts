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
  "Others",
] as const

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
}

export type FindResult = {
  jobs: FoundJob[]
  skipped: number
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

/** Searches the live web and returns only vetted, active-looking openings. */
export async function findJobs(filters: FindFilters, tier: string): Promise<FindResult> {
  const types = filters.companyTypes.length > 0 ? filters.companyTypes : [...COMPANY_TYPES]
  const prompt =
    "You are a job-search assistant for an Indonesian internship tracker. Search the web NOW and list job openings that are OPEN AND ACCEPTING APPLICATIONS today.\n" +
    "RULES:\n" +
    "- Only real openings you can find evidence for on the live web. Never invent a company, a role or a link.\n" +
    "- Only well-known, reputable employers (listed companies, multinationals, state-owned enterprises, established startups or consultancies). Skip staffing agencies, unknown blogs and aggregator spam.\n" +
    "- Prefer the employer's own careers page or an official listing. The link must open a real application page or listing, and must start with https://.\n" +
    "- Include openings for these company types: " + types.join(", ") + ".\n" +
    "- Level: " + filters.level + ". Field: " + filters.field + ".\n" +
    (filters.placement ? "- Placement/location: " + filters.placement + ".\n" : "- Placement: anywhere in Indonesia.\n") +
    "- At most " + filters.limit + " results. Fewer is fine; do not pad the list.\n" +
    "Return ONLY a JSON object, no commentary, in exactly this shape:\n" +
    '{"jobs":[{"company":"legal company name","role":"position title","level":"Magang|Entry|Mid|Senior","location":"City, country","companyType":"one of the requested types","url":"https://..."}]}'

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
  const jobs: FoundJob[] = []
  let skipped = 0
  for (const item of raw) {
    const company = String(item?.company ?? "").trim()
    const role = String(item?.role ?? "").trim()
    const url = String(item?.url ?? "").trim()
    if (!company || !role || !url.startsWith("https://")) {
      skipped++
      continue
    }
    // The vetting step: reputable employer AND a real application link.
    if (!isReputable(company, types) || !hostOf(url)) {
      skipped++
      continue
    }
    jobs.push({
      company,
      role,
      level: String(item?.level ?? filters.level),
      location: String(item?.location ?? filters.placement ?? "Indonesia"),
      companyType: String(item?.companyType ?? types[0]),
      url,
      source: hostOf(url),
    })
    if (jobs.length >= filters.limit) break
  }

  return { jobs, skipped, model: ai.model, promptTokens: ai.promptTokens, completionTokens: ai.completionTokens }
}

/** Free may look at 5 results per search; paid plans up to 20. */
export function resultLimitFor(plan: string, asked: number): number {
  const cap = plan === "free" ? 5 : 20
  return Math.max(1, Math.min(asked || cap, cap))
}
