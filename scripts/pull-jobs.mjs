// pull-jobs.mjs — penarik lowongan publik Karirhub Kemnaker (Rp0, tanpa OpenRouter).
//
// Sumber: https://karirhub.kemnaker.go.id — portal resmi Kementerian Ketenagakerjaan RI.
// robots.txt: `User-agent: * Allow: /` dan `Disallow: /api/`. Script ini HANYA mengambil
// halaman publik `/lowongan-dalam-negeri/lowongan...` (diizinkan) dan TIDAK memanggil /api/.
// Data lowongan sudah tersedia lengkap di HTML (SSR / payload RSC), jadi tidak perlu browser
// dan tidak perlu endpoint API yang dilarang.
//
// Pakai:
//   node scripts/pull-jobs.mjs --pages=6 --limit=40      (uji cepat)
//   node scripts/pull-jobs.mjs --pages=80                 (produksi lokal)
// Output: data/job-pulls/karirhub-jobs.csv  (+ .json mentah, + ringkasan)
import fs from "node:fs"
import path from "node:path"

const BASE = "https://karirhub.kemnaker.go.id"
const LIST = BASE + "/lowongan-dalam-negeri/lowongan"
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36"

const arg = (k, d) => {
  const hit = process.argv.find((a) => a.startsWith(`--${k}=`))
  return hit ? Number(hit.split("=")[1]) : d
}
const PAGES = arg("pages", 80)
const LIMIT = arg("limit", 0) // 0 = semua
const CONC = arg("concurrency", 4)
const DELAY_MS = arg("delay", 150)
const OUT_DIR = path.resolve("data/job-pulls")

// ---------------------------------------------------------------------------
// Kelompok tujuan (9 grup kerja tetap + 1 magang). Kata kunci dicocokkan pada
// judul + bidang pekerjaan + industri + deskripsi + kualifikasi + pendidikan.
// FK (Kedokteran) sengaja TIDAK punya grup: lowongan medis tidak masuk mana pun.
// ---------------------------------------------------------------------------
const GROUPS = [
  {
    id: "FT",
    name: "FT — Fakultas Teknik",
    keywords: ["teknik industri", "industrial engineering", "teknik mesin", "mechanical", "teknik elektro",
      "electrical", "teknik sipil", "civil", "teknik kimia", "chemical engineer", "arsitektur", "architecture",
      "teknik lingkungan", "instrumentasi", "maintenance engineer", "process engineer", "qc engineer",
      "production engineer", "drafter", "autocad", "k3", "hse", "keselamatan kerja", "sipil", "konstruksi"],
  },
  {
    id: "FEB",
    name: "FEB — Ekonomi & Bisnis",
    keywords: ["akuntansi", "accounting", "finance", "keuangan", "manajemen", "management", "bisnis",
      "business development", "ekonomi", "economics", "audit", "pajak", "tax", "perbankan", "banking",
      "kredit", "analis kredit", "treasury", "collections", "purchasing", "procurement", "investasi"],
  },
  {
    id: "FH",
    name: "FH — Hukum",
    keywords: ["hukum", "legal", "litigasi", "litigation", "notaris", "compliance", "contract",
    "perjanjian", "paralegal", "lawyer", "advokat", "corporate secretary"],
  },
  {
    id: "FASILKOM",
    name: "Fasilkom / IT",
    keywords: ["software", "developer", "programmer", "informatika", "it support", "support it",
      "network", "jaringan", "sysadmin", "system administrator", "data analyst", "data engineer", "qlik",
      "power bi", "sql", "web", "mobile", "qa engineer", "cyber", "helpdesk", "erp", "sap", "ui/ux",
      "machine learning", "cloud", "devops", "backend", "frontend", "fullstack", "komputer"],
  },
  {
    id: "FISIP",
    name: "FISIP — Sosial, Politik & Komunikasi",
    keywords: ["komunikasi", "communication", "public relations", "humas", "marketing communication",
      "social media", "content", "journalis", "jurnalis", "hubungan internasional", "international relations",
      "sosial", "csr", "community", "pemerintahan", "politik", "administrasi publik", "public relation",
      "brand", "digital marketing", "copywriter", "public speaking"],
  },
  {
    id: "PSIKOLOGI",
    name: "Psikologi",
    keywords: ["psikolog", "psycholog", "hrd", "human resource", "rekrutmen", "recruitment", "talent",
      "training", "people development", "hr ", "hr officer", "hr staff", "konseling", "counseling",
      "assessment", "learning and development"],
  },
  {
    id: "FMIPA",
    name: "FMIPA — Sains, Data & Aktuaria",
    keywords: ["kimia", "chemistry", "laboratorium", "laboratory", "biologi", "biology", "fisika", "physics",
      "matematika", "mathematics", "statistik", "statistic", "aktuaria", "actuary", "riset", "research",
      "r&d", "quality control", "qc ", "qa ", "farmasi", "pharmacy", "analis laboratorium", "geologi",
      "metrologi", "mikrobiologi"],
  },
  {
    id: "PERTANIAN",
    name: "Pertanian & Teknologi Pangan",
    keywords: ["pertanian", "agriculture", "agribisnis", "agroteknologi", "teknologi pangan", "food technology",
      "food", "pangan", "peternakan", "perikanan", "kehutanan", "agronomi", "hse pangan", "quality assurance food",
      "gudang pangan", "hortikultura", "perkebunan", "sawit"],
  },
  {
    id: "FIB",
    name: "FIB — Bahasa, Sastra & Kreatif",
    keywords: ["bahasa", "language", "sastra", "literature", "penerjemah", "translator", "interpreter",
      "content writer", "copywriter", "editor", "desain grafis", "graphic design", "designer", "visual",
      "sejarah", "antropologi", "budaya", "cultural", "tour", "pariwisata", "perhotelan", "hospitality",
      "fotografer", "video editor", "kreatif"],
  },
  {
    id: "MAGANG",
    name: "Magang / Internship (semua jurusan non-FK)",
    keywords: ["magang", "internship", "intern", "apprentice", "pemagangan", "trainee", "management trainee",
      "mt ", "graduate program", "fresh graduate program", "on the job training", "ojt", "pkl"],
    byJobType: true, // dipicu juga oleh jobType = Internship
  },
]

// Jenis perusahaan dari nama/industri. Urutan penting: yang lebih spesifik dulu.
const BUMN = ["telkom", "pln", "pertamina", "pupuk", "krakatau", "biofarma", "kimia farma", "perumnas", "bulog",
  "antam", "pelindo", "angkasa pura", "kai", "kereta api", "bank mandiri", "bri", "bni", "pelni", "sarinah",
  "danareksa", "bahana", "injourney", "waskita", "hutama karya", "wijaya karya", "pegadaian", "taspen",
  "pos indonesia", "peruri", "pindad", "len industri", "indonesia power", "perhutani", "bpjs", "lembaga",
  "kementerian", "pemerintah", "pemkot", "pemprov", "dinas"]
const MNC = ["unilever", "nestl", "procter", "p&g", "coca-cola", "pepsico", "johnson", "l'oreal", "danone",
  "mondelez", "colgate", "schneider", "siemens", "mars", "dhl", "maersk", "totalenergies", "chevron",
  "cargill", "basf", "lg ", "samsung", "bosch", "3m", "bayer", "abbott", "astrazeneca", "novartis",
  "walmart", "amazon", "google", "microsoft", "mcdonald", "kfc", "ikea", "decathlon", "aeon", "lotte"]
const STARTUP = ["gojek", "goto", "tokopedia", "traveloka", "bukalapak", "shopee", "lazada", "halodoc", "xendit",
  "ruangguru", "blibli", "tiket.com", "efishery", "amartha", "kredivo", "cermati", "kitabisa", "pinhome",
  "sayurbox", "sirclo", "mekari", "flip", "jenius"]
const KONSULTAN = ["mckinsey", "boston consulting", "bcg", "bain", "deloitte", "pwc", "kpmg", "ernst", "accenture",
  "konsultan", "consulting", "consultant", "grant thornton", "bdo", "crowe", "mazars"]
const FMCG_MANUFAKTUR = ["indofood", "mayora", "garudafood", "wing", "kalbe", "ultrajaya", "sinar mas", "wilmar",
  "orang tua", "nutrifood", "tempo scan", "cimory", "toyota", "honda", "suzuki", "mitsubishi", "daihatsu",
  "hyundai", "wuling", "panasonic", "sharp", "gudang garam", "djarum", "sampoerna", "chandra asri",
  "semen indonesia", "holcim", "manufaktur", "manufactur", "pabrik", "mill", "industri"]

function companyTypeOf(name, industry) {
  const s = ((name || "") + " " + (industry || "")).toLowerCase()
  const hit = (list) => list.some((k) => s.includes(k))
  if (hit(BUMN)) return "BUMN"
  if (hit(KONSULTAN)) return "Konsultan"
  if (hit(STARTUP)) return "Startup"
  if (hit(MNC)) return "Multinasional (MNC)"
  if (hit(FMCG_MANUFAKTUR)) return "FMCG / Manufaktur"
  if (/retail|wholesale|perdagangan|trading/.test(s)) return "Korporat Swasta"
  return "Korporat Swasta"
}

// ---------------------------------------------------------------------------
// Ekstraksi: payload RSC berisi objek `vacancy` lengkap.
// ---------------------------------------------------------------------------
function rscText(html) {
  const parts = []
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g
  let m
  while ((m = re.exec(html)) !== null) {
    try {
      parts.push(JSON.parse(m[1]))
    } catch {
      /* chunk rusak: lewati */
    }
  }
  return parts.join("")
}

function extractVacancy(flight) {
  const i = flight.indexOf('"vacancy":')
  if (i === -1) return null
  const s = flight.indexOf("{", i)
  if (s === -1) return null
  let depth = 0, inStr = false, esc = false
  for (let k = s; k < flight.length; k++) {
    const c = flight[k]
    if (inStr) {
      if (esc) esc = false
      else if (c === "\\") esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === "{") depth++
    else if (c === "}") {
      depth--
      if (depth === 0) {
        const raw = flight.slice(s, k + 1).replace(/([:,\[])\s*\$[A-Za-z0-9:.$_-]+/g, "$1null")
        try {
          return JSON.parse(raw)
        } catch {
          return null
        }
      }
    }
  }
  return null
}

const stripHtml = (s) =>
  String(s || "").replace(/<\/(p|li|ul|ol|div|h\d)>/g, " ").replace(/<[^>]*>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim().slice(0, 600)

async function get(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "id-ID,id;q=0.9,en;q=0.8" },
    signal: AbortSignal.timeout(25000),
  })
  return { status: res.status, body: res.ok ? await res.text() : "" }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const FIELD_WEIGHT = { title: 6, jobFunction: 4, industry: 2, education: 1, skills: 1, detail: 1 }
const MATCH_FLOOR = 6 // minimal satu hit di JUDUL, atau >=2 hit di bidang pekerjaan

const MAJORS_BY_GROUP = {
  FT: ["Teknik Industri", "Teknik Mesin", "Teknik Elektro", "Teknik Sipil"],
  FEB: ["Akuntansi", "Manajemen", "Ekonomi"],
  FH: ["Hukum"],
  FASILKOM: ["Informatika", "Sistem Informasi", "Ilmu Komputer"],
  FISIP: ["Ilmu Komunikasi", "Hubungan Internasional", "Ilmu Administrasi"],
  PSIKOLOGI: ["Psikologi"],
  FMIPA: ["Kimia", "Biologi", "Matematika", "Statistika", "Farmasi"],
  PERTANIAN: ["Agribisnis", "Teknologi Pangan", "Agroteknologi"],
  FIB: ["Sastra", "Bahasa Inggris", "Desain Komunikasi Visual"],
}

/* Skor per grup: hit di judul jauh lebih kuat daripada hit di deskripsi, supaya
   lowongan generik (sales/admin/operator) tidak nyasar ke banyak grup sekaligus. */
function scoreGroups(job) {
  const fields = {
    title: job.title || "",
    jobFunction: job.jobFunction || "",
    industry: job.industry || "",
    education: job.education || "",
    skills: job.skills || "",
    detail: (job.description || "") + " " + (job.qualification || ""),
  }
  for (const k of Object.keys(fields)) fields[k] = String(fields[k]).toLowerCase()
  const scores = {}
  for (const g of GROUPS) {
    if (g.byJobType) continue
    let sc = 0
    for (const k of g.keywords) {
      for (const f of Object.keys(fields)) if (fields[f].includes(k)) sc += FIELD_WEIGHT[f]
    }
    if (sc >= MATCH_FLOOR) scores[g.id] = sc
  }
  return scores
}

function classify(job) {
  const hay = ((job.title || "") + " " + (job.description || "")).toLowerCase()
  const isIntern =
    /internship|magang|pemagangan|apprentice|trainee/i.test(job.jobType || "") ||
    /\b(magang|intern|pemagangan|apprentice)\b/.test(hay)

  const ranked = Object.entries(scoreGroups(job)).sort((a, b) => b[1] - a[1])

  /* Grup Magang berdiri sendiri: 9 grup lain fokus kerja tetap/MT/fresh graduate. */
  if (isIntern) {
    const best = ranked[0]?.[0]
    return { groups: ["MAGANG"], majorTags: best ? MAJORS_BY_GROUP[best] : ["Semua Jurusan"] }
  }

  /* Maksimal 2 grup teratas — sisanya tidak dipaksakan. Tanpa skor cukup, lowongan
     tidak masuk grup mana pun (dibuang dari seed, bukan ditempeli tag asal-asalan). */
  const top = ranked.slice(0, 2).map(([id]) => id)
  if (!top.length) return { groups: [], majorTags: [] }
  return { groups: top, majorTags: [...new Set(top.flatMap((id) => MAJORS_BY_GROUP[id] || []))] }
}

// ---------------------------------------------------------------------------
async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  console.log(`Karirhub pull — pages=${PAGES} limit=${LIMIT || "semua"} conc=${CONC}`)

  // 1. Kumpulkan link lowongan dari halaman daftar (path diizinkan robots.txt).
  const links = new Map()
  for (let p = 1; p <= PAGES; p++) {
    const url = p === 1 ? LIST : `${LIST}?page=${p}`
    let html = ""
    try {
      const r = await get(url)
      if (r.status !== 200) {
        console.log(`  halaman ${p}: HTTP ${r.status} — berhenti`)
        break
      }
      html = r.body
    } catch (e) {
      console.log(`  halaman ${p}: ${e.message} — berhenti`)
      break
    }
    const found = html.match(/\/lowongan-dalam-negeri\/lowongan\/[a-z0-9-]+/g) || []
    const before = links.size
    for (const l of found) links.set(l, BASE + l)
    if (links.size === before) {
      console.log(`  halaman ${p}: tidak ada link baru — berhenti`)
      break
    }
    if (p % 10 === 0 || p === 1) console.log(`  halaman ${p}: total ${links.size} link`)
    await sleep(DELAY_MS)
  }

  let urls = [...links.values()]
  if (LIMIT) urls = urls.slice(0, LIMIT)
  console.log(`Terkumpul ${urls.length} lowongan; mengambil detail...`)

  // 2. Ambil detail (sekaligus verifikasi link hidup: HTTP 200 + status published).
  const today = new Date().toISOString().slice(0, 10)
  const rows = []
  const stats = { http: 0, nojson: 0, closed: 0, expired: 0, ok: 0 }
  let cursor = 0
  async function worker() {
    while (cursor < urls.length) {
      const i = cursor++
      const url = urls[i]
      try {
        const r = await get(url)
        if (r.status !== 200) { stats.http++; continue }
        const v = extractVacancy(rscText(r.body))
        if (!v || !v.title) { stats.nojson++; continue }
        if (v.status && v.status !== "published") { stats.closed++; continue }
        const exp = v.expiresAt ? String(v.expiresAt).slice(0, 10) : null
        if (exp && exp < today) { stats.expired++; continue }

        const cls = classify({
          title: v.title,
          jobFunction: v.jobFunction?.name,
          industry: v.employer?.employerable?.industry?.name,
          description: stripHtml(v.description),
          qualification: stripHtml(v.qualification),
          education: v.minEducation?.name,
          skills: (v.skills || []).join(" "),
          jobType: v.jobType?.name,
        })
        rows.push({
          url,
          title: v.title,
          company: v.employer?.name || "",
          company_type: companyTypeOf(v.employer?.name, v.employer?.employerable?.industry?.name),
          industry: v.employer?.employerable?.industry?.name || "",
          job_type: v.jobType?.name || "",
          job_function: v.jobFunction?.name || "",
          education: v.minEducation?.name || "",
          location: v.region?.name || "",
          published_at: v.publishedAt ? String(v.publishedAt).slice(0, 10) : "",
          expires_at: exp || "",
          major_tags: cls.majorTags.join("|"),
          groups: cls.groups.join("|"),
          description: stripHtml(v.description).slice(0, 300),
          qualification: stripHtml(v.qualification).slice(0, 300),
        })
        stats.ok++
      } catch {
        stats.http++
      }
      if (stats.ok % 100 === 0 && stats.ok > 0 && i % 100 === 0) await sleep(DELAY_MS)
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker))

  // 3. CSV + ringkasan.
  const cols = ["url", "title", "company", "company_type", "industry", "job_type", "job_function",
    "education", "location", "published_at", "expires_at", "groups", "major_tags", "description", "qualification"]
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n")
  fs.writeFileSync(path.join(OUT_DIR, "karirhub-jobs.csv"), csv, "utf8")
  fs.writeFileSync(path.join(OUT_DIR, "karirhub-jobs.json"), JSON.stringify(rows, null, 2), "utf8")

  console.log(`\nSelesai: ${stats.ok} lowongan aktif tersimpan`)
  console.log(`  gagal HTTP: ${stats.http} · tanpa JSON: ${stats.nojson} · tidak published: ${stats.closed} · kedaluwarsa: ${stats.expired}`)

  const per = {}
  for (const g of GROUPS) per[g.id] = rows.filter((r) => r.groups.split("|").includes(g.id))
  console.log("\nJumlah per grup:")
  for (const g of GROUPS) {
    const n = per[g.id].length
    console.log(`  ${g.id.padEnd(10)} ${String(n).padStart(4)}${n < 100 ? "   <-- di bawah 100" : ""}  ${g.name}`)
  }
  console.log(`  ${"(tak masuk grup)".padEnd(10)} ${String(rows.filter((r) => !r.groups).length).padStart(4)}`)

  console.log("\n3 contoh per grup:")
  for (const g of GROUPS) {
    console.log(`\n== ${g.name} (${per[g.id].length}) ==`)
    for (const r of per[g.id].slice(0, 3)) {
      console.log(`  • ${r.title} — ${r.company} [${r.company_type}]`)
      console.log(`    ${r.location.split(",").slice(-2).join(",").trim()} | ${r.job_type} | exp ${r.expires_at || "-"} | tags: ${r.major_tags}`)
      console.log(`    ${r.url}`)
    }
  }
  console.log(`\nCSV: ${path.join(OUT_DIR, "karirhub-jobs.csv")}`)
}

main().catch((e) => {
  console.error("GAGAL:", e.message)
  process.exit(1)
})
