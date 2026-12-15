export type Internship = {
  id: string
  company_name: string
  role: string | null
  location: string | null
  work_type: string | null
  is_paid: boolean | null
  poster_url: string | null
  source_url: string | null
  open_date: string | null
  deadline: string | null
  deadline_type: string | null
  timing_note: string | null
  start_date: string | null
  duration_months: number | null
  status: string
  notes: string | null
  match_score: number | null
  match_reasons: string | null
}

export const ACCENTS = ["pink", "yellow", "blue", "green"] as const
export type Accent = (typeof ACCENTS)[number]
export const accentAt = (i: number): Accent => ACCENTS[i % ACCENTS.length]

export const STATUSES = [
  { key: "todo", label: "To Do", chip: "iq-chip--pink", tab: "iq-tab--todo" },
  { key: "applied", label: "Applied", chip: "iq-chip--yellow", tab: "iq-tab--applied" },
  { key: "screening", label: "Screening", chip: "iq-chip--blue", tab: "iq-tab--interview" },
  { key: "test", label: "Online Test", chip: "iq-chip--blue", tab: "iq-tab--interview" },
  { key: "interview", label: "Interview", chip: "iq-chip--blue", tab: "iq-tab--interview" },
  { key: "offer", label: "Offer", chip: "iq-chip--green", tab: "iq-tab--offer" },
  { key: "rejected", label: "Rejected", chip: "iq-chip--rejected", tab: "iq-tab--rejected" },
]

export function statusMeta(key: string) {
  return STATUSES.find((s) => s.key === key) || STATUSES[0]
}

// Options for the "deadline / timing" selector when adding an internship.
export const DEADLINE_TYPES = [
  { key: "date", label: "Specific date" },
  { key: "urgent", label: "Urgent hiring" },
  { key: "until_filled", label: "Open until filled" },
  { key: "asap", label: "ASAP / rolling" },
]

/* Domains of companies that show up often in Sloe (official groups and trackers).
   Keys are the cleaned name from cleanCompany(). Only these get a logo: guessing
   "<name>.com" for the rest often lands on an unrelated site with its own icon, so
   unknown companies show Momo instead. Add a line here when a company becomes common. */
const KNOWN_DOMAINS: Record<string, string> = {
  astrainternational: "astra.co.id",
  astra: "astra.co.id",
  bureauveritas: "bureauveritas.com",
  schneiderelectric: "se.com",
  ey: "ey.com",
  byd: "byd.com",
  monee: "monee.id",
  worley: "worley.com",
  microntechnology: "micron.com",
  paragoncorp: "paragon-innovation.com",
  paragon: "paragon-innovation.com",
  pwc: "pwc.com",
  hatch: "hatch.com",
  tiktok: "tiktok.com",
  kawanlama: "kawanlamagroup.com",
  unilever: "unilever.com",
  flip: "flip.id",
  ocbc: "ocbc.id",
  dealls: "dealls.com",
  cermatifintech: "cermati.com",
  siemens: "siemens.com",
  siemenshealthineers: "siemens-healthineers.com",
  aurecon: "aurecongroup.com",
  shopee: "shopee.co.id",
  kopikenangan: "kopikenangan.com",
  jpmorganchase: "jpmorganchase.com",
  bdo: "bdo.global",
  hmsampoerna: "sampoerna.com",
  sampoerna: "sampoerna.com",
  alcon: "alcon.com",
  proctergamblehomeproducts: "pg.com",
  proctergamble: "pg.com",
  app: "app.co.id",
  banksinarmas: "banksinarmas.com",
  unitednations: "un.org",
  prudential: "prudential.co.id",
  uob: "uob.co.id",
  pertamina: "pertamina.com",
  larsentoubro: "larsentoubro.com",
  fifgroup: "fifgroup.co.id",
  arup: "arup.com",
  mekari: "mekari.com",
  mayora: "mayora.com",
  loreal: "loreal.com",
  japfa: "japfacomfeed.co.id",
  siloamhospitals: "siloamhospitals.com",
  garudafood: "garudafood.com",
  dbsbank: "dbs.com",
  dbs: "dbs.com",
  kbbank: "kbbank.co.id",
  cimbniaga: "cimbniaga.co.id",
  pepsico: "pepsico.com",
  bp: "bp.com",
  kredivo: "kredivo.com",
  bcasyariah: "bcasyariah.co.id",
  bca: "bca.co.id",
  mandiri: "bankmandiri.co.id",
  bankmandiri: "bankmandiri.co.id",
  bri: "bri.co.id",
  bni: "bni.co.id",
  telkom: "telkom.co.id",
  telkomsel: "telkomsel.com",
  gojek: "gojek.com",
  goto: "gotocompany.com",
  tokopedia: "tokopedia.com",
  traveloka: "traveloka.com",
  grab: "grab.com",
  deloitte: "deloitte.com",
  kpmg: "kpmg.com",
  google: "google.com",
  microsoft: "microsoft.com",
  nestle: "nestle.com",
  danone: "danone.com",
  indofood: "indofood.com",
  wingsgroup: "wingscorp.com",
  amman: "amman.co.id",
  ammanmineralnusatenggara: "amman.co.id",
  ptpn: "ptpn.id",
  mcdermott: "mcdermott.com",
  stickearn: "stickearn.com",
  bankneocommerce: "bankneocommerce.co.id",
  shinhan: "shinhan.co.id",
  kemnaker: "kemnaker.go.id",
  kementerianketenagakerjaan: "kemnaker.go.id",
  csis: "csis.or.id",
  mpm: "mpm-group.com",
  adaro: "adaro.com",
  unitedtractors: "unitedtractors.com",
  astrahondamotor: "astra-honda.com",
  toyota: "toyota.astra.co.id",
  sinarmas: "sinarmas.com",
  djarum: "djarum.com",
  gudanggaram: "gudanggaramtbk.com",
  kalbefarma: "kalbe.co.id",
  kalbe: "kalbe.co.id",
  indosat: "ioh.co.id",
  indosatooredoohutchison: "ioh.co.id",
  xl: "xl.co.id",
  xlaxiata: "xl.co.id",
  bukalapak: "bukalapak.com",
  blibli: "blibli.com",
  ruangguru: "ruangguru.com",
  accenture: "accenture.com",
  mckinsey: "mckinsey.com",
  bcg: "bcg.com",
  ibm: "ibm.com",
  oracle: "oracle.com",
  sap: "sap.com",
  amazon: "amazon.com",
  amazonwebservices: "aws.amazon.com",
  meta: "meta.com",
  samsung: "samsung.com",
  lg: "lg.com",
  huawei: "huawei.com",
  bayer: "bayer.com",
  abbott: "abbott.com",
  philipmorris: "pmi.com",
  bat: "bat.com",
  ptpertamina: "pertamina.com",
  pln: "pln.co.id",
  semenindonesia: "sig.id",
  wika: "wika.co.id",
  waskitakarya: "waskita.co.id",
  bsi: "bankbsi.co.id",
  banksyariahindonesia: "bankbsi.co.id",
  btn: "btn.co.id",
  permatabank: "permatabank.com",
  maybank: "maybank.co.id",
  danamon: "danamon.co.id",
  hsbc: "hsbc.co.id",
  citi: "citigroup.com",
  standardchartered: "sc.com",
  allianz: "allianz.co.id",
  manulife: "manulife.co.id",
  axa: "axa.co.id",
  freeport: "ptfi.co.id",
  vale: "vale.com",
  chevron: "chevron.com",
  exxonmobil: "exxonmobil.com",
  shell: "shell.com",
  totalenergies: "totalenergies.com",
  smart: "smart-tbk.com",
  wilmar: "wilmar-international.com",
  cocacola: "coca-colacompany.com",
  heineken: "theheinekencompany.com",
  mondelez: "mondelezinternational.com",
  frieslandcampina: "frisianflag.com",
  ajinomoto: "ajinomoto.com",
}

const NOISE =
  /\b(pt|p\.t|tbk|persero|ltd|inc|corp|corporation|co|company|group|indonesia|in indonesia|international|global|holdings?|careers?|talent candidate|life assurance|cabang .*)\b/g

/** Lowercase letters and digits only, with legal forms and filler words removed. */
export function cleanCompany(company: string): string {
  let s = company.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  s = s.replace(/\(.*?\)/g, " ") // "(PT Mitra ...)"
  s = s.split(/\s[–—-]\s/)[0] // "Dealls – Jobs, CV & Mentoring"
  s = s.replace(/&/g, " ").replace(NOISE, " ")
  return s.replace(/[^a-z0-9]/g, "")
}

export function guessDomain(company: string | null): string {
  if (!company) return ""
  const raw = company.trim()
  // "Laku6.com", "Vplus.id": the name already is a domain.
  const asDomain = raw.toLowerCase().match(/^[a-z0-9-]+\.(com|id|co\.id|io|ai|net|org)$/)
  if (asDomain) return asDomain[0]
  const key = cleanCompany(raw)
  if (!key) return ""
  return KNOWN_DOMAINS[key] ?? ""
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export function fmtShort(iso?: string | null): string {
  if (!iso) return "-"
  const d = new Date(iso)
  if (isNaN(d.getTime())) return "-"
  return d.getDate() + " " + MONTHS_EN[d.getMonth()]
}

/** Registration window text, e.g. "12 Jul - 30 Jul". Uses an en dash, never an em dash. */
export function fmtRange(open?: string | null, close?: string | null): string | null {
  const o = open ? fmtShort(open) : null
  const c = close ? fmtShort(close) : null
  if (o && c) return o + " \u2013 " + c
  if (c) return "Until " + c
  if (o) return "From " + o
  return null
}

export function daysUntil(iso?: string | null): number | null {
  if (!iso) return null
  const d = new Date(iso)
  if (isNaN(d.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  d.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - today.getTime()) / 86400000)
}

export function deadlineChip(iso?: string | null): { label: string; cls: string } | null {
  const n = daysUntil(iso)
  if (n === null) return null
  if (n < 0) return { label: "Passed", cls: "iq-chip--rejected" }
  if (n === 0) return { label: "Today", cls: "iq-chip--pink" }
  if (n === 1) return { label: "Tomorrow", cls: "iq-chip--pink" }
  if (n <= 3) return { label: n + " days", cls: "iq-chip--yellow" }
  if (n <= 7) return { label: n + " days", cls: "iq-chip--blue" }
  return { label: n + " days", cls: "iq-chip--green" }
}

const TIMING_LABELS: Record<string, string> = {
  urgent: "Urgent hiring",
  until_filled: "Open until filled",
  asap: "ASAP / rolling",
}

/**
 * Chip for a card's corner. When the internship uses a flexible timing
 * (urgent / open until filled / asap) it shows that label; otherwise it falls
 * back to the normal countdown chip based on the deadline date.
 */
export function timingChip(it: {
  deadline?: string | null
  deadline_type?: string | null
}): { label: string; cls: string } | null {
  const t = it.deadline_type || "date"
  if (t === "urgent") return { label: "Urgent hiring", cls: "iq-chip--rejected" }
  if (t === "until_filled") return { label: "Open until filled", cls: "iq-chip--yellow" }
  if (t === "asap") return { label: "ASAP / rolling", cls: "iq-chip--yellow" }
  return deadlineChip(it.deadline)
}

/** Human text for the deadline field: a date, or a flexible timing label. */
export function timingLabel(it: {
  deadline?: string | null
  deadline_type?: string | null
  timing_note?: string | null
}): string {
  const t = it.deadline_type || "date"
  const base = TIMING_LABELS[t]
  if (base) return it.timing_note ? base + " \u00b7 " + it.timing_note : base
  return fmtShort(it.deadline)
}

// Ensure an external URL has a protocol so it opens correctly (fixes the 404
// when a link was saved without http/https and got treated as a path under
// sloe.my.id).
export function externalHref(url: string | null | undefined): string {
  const u = (url || "").trim()
  if (!u) return "#"
  if (/^https?:\/\//i.test(u)) return u
  if (/^(mailto:|tel:)/i.test(u)) return u
  return "https://" + u.replace(/^\/+/, "")
}
