"use client"

import { useState } from "react"
import { Icon } from "@/components/Icons"
import { csx } from "@/lib/csx"
import { searchJobs, importFoundJobs } from "@/app/actions/jobs"
import { COMPANY_TYPES, FIELDS, LEVELS, type CompanyType, type FoundJob } from "@/lib/jobfind"
import { LoadingTips } from "@/components/LoadingTips"
import { useT } from "@/lib/i18n/client"

/* AI Job Finder (BETA): pick filters, search the live web, then keep only what
   you want. Built from the same modal and form classes the rest of the app uses,
   so nothing about the existing layout changes. */
export function JobFinderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const [types, setTypes] = useState<CompanyType[]>([])
  const [level, setLevel] = useState<string>("Magang")
  const [major, setMajor] = useState("")
  const [field, setField] = useState<string>(FIELDS[0])
  const [placement, setPlacement] = useState("")
  const [limit, setLimit] = useState(5)
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [jobs, setJobs] = useState<FoundJob[]>([])
  const [dropped, setDropped] = useState({ dead: 0, unreputable: 0, malformed: 0 })
  const [searching, setSearching] = useState(false)
  const [cap, setCap] = useState(5)
  const [picked, setPicked] = useState<string[]>([])

  if (!open) return null

  const key = (j: FoundJob) => j.url

  function toggleType(t: CompanyType) {
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))
  }

  function togglePick(j: FoundJob) {
    setPicked((prev) => (prev.includes(key(j)) ? prev.filter((x) => x !== key(j)) : [...prev, key(j)]))
  }

  async function run() {
    setBusy(true)
    setSearching(true)
    setError("")
    setNotice("")
    setJobs([])
    setPicked([])
    setDropped({ dead: 0, unreputable: 0, malformed: 0 })
    try {
      const res = await searchJobs({ companyTypes: types, level, major, field, placement, limit })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setJobs(res.jobs)
      setDropped(res.dropped)
      setCap(res.limit)
      setLimit(res.limit)
      if (res.jobs.length === 0) {
        // Honest empty state: say what was thrown away and that nothing was billed.
        const parts: string[] = []
        if (res.dropped.dead) parts.push(t("{n} links were dead or the role had closed", { n: res.dropped.dead }))
        if (res.dropped.unreputable) parts.push(t("{n} results came from untrusted sources", { n: res.dropped.unreputable }))
        if (res.dropped.malformed) parts.push(t("{n} results were incomplete", { n: res.dropped.malformed }))
        setNotice(
          t("No matching open roles found yet.") +
            (parts.length ? " " + t("Left out: {list}.", { list: parts.join(", ") }) : "") +
            " " + t("No AI action was used because nothing was found. Try a wider search: add a company type, change the job level, or leave the location empty."),
        )
      } else {
        setNotice(
          t("{n} open roles found, links checked.", { n: res.jobs.length }) +
            (res.spent ? " " + t("This search used 1 AI action.") : ""),
        )
      }
    } catch {
      setError(t("The search could not run. Please try again."))
    } finally {
      setBusy(false)
      setSearching(false)
    }
  }

  async function add(chosen: FoundJob[]) {
    if (chosen.length === 0) return
    setImporting(true)
    setError("")
    setNotice("")
    try {
      const res = await importFoundJobs(chosen)
      if (res.added > 0) {
        setNotice(`${res.added} job(s) added to your dashboard. Each one used 1 AI action.`)
        const done = chosen.slice(0, res.added).map(key)
        setJobs((prev) => prev.filter((j) => !done.includes(key(j))))
        setPicked([])
      }
      if (res.error) setError(res.error)
    } catch {
      setError(t("Could not add the jobs. Please try again."))
    } finally {
      setImporting(false)
    }
  }

  const chosen = jobs.filter((j) => picked.includes(key(j)))

  return (
    <div className="iq-modal-scrim is-open" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="iq-modal" style={csx("max-width:720px")}>
        <div className="iq-modal__head">
          <h3>
            {t("Job Finder")} <span className="iq-chip iq-chip--blue">{t("BETA")}</span>
          </h3>
          <button className="iq-modal__x" onClick={onClose}>
            <Icon name="ic-close" className="ic ic-16" />
          </button>
        </div>
        <div className="iq-modal__body">
          <p className="muted" style={csx("font-size:13px;margin-bottom:14px")}>
            {t("Sloe searches the live web for openings that are still accepting applications, across official company career pages, job portals and LinkedIn. One AI action per search, and one more for each job you add.")}
          </p>

          <label className="iq-form-row" style={csx("display:block;margin-bottom:10px")}>
            <span className="muted" style={csx("font-size:12px;display:block;margin-bottom:6px")}>
              {t("Company type (pick one or more)")}
            </span>
            <span className="row" style={csx("gap:8px;flex-wrap:wrap")}>
              {COMPANY_TYPES.map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => toggleType(ct)}
                  className={"iq-chip " + (types.includes(ct) ? "iq-chip--blue" : "")}
                  aria-pressed={types.includes(ct)}
                >
                  {types.includes(ct) ? "✓ " : ""}
                  {ct}
                </button>
              ))}
            </span>
          </label>

          <div className="row" style={csx("gap:10px;flex-wrap:wrap;margin-bottom:10px")}>
            <label style={csx("flex:1;min-width:170px")}>
              <span className="muted" style={csx("font-size:12px;display:block;margin-bottom:6px")}>
                {t("Major (optional)")}
              </span>
              <input
                className="iq-input"
                placeholder={t("Communication, Industrial Engineering...")}
                value={major}
                onChange={(e) => setMajor(e.target.value)}
              />
            </label>
            <label style={csx("flex:1;min-width:170px")}>
              <span className="muted" style={csx("font-size:12px;display:block;margin-bottom:6px")}>
                {t("Field or role (optional)")}
              </span>
              <select className="iq-select" value={field} onChange={(e) => setField(e.target.value)}>
                {FIELDS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label style={csx("flex:1;min-width:150px")}>
              <span className="muted" style={csx("font-size:12px;display:block;margin-bottom:6px")}>
                {t("Job level")}
              </span>
              <select className="iq-select" value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted" style={csx("font-size:12px;margin:-4px 0 12px")}>
            {t("Major and field are optional. Pick a company type and a job level to start. With a major, Sloe looks for two kinds of roles: ones that name that major, and other roles that suit its graduates.")}
          </p>

          <div className="row" style={csx("gap:10px;flex-wrap:wrap;margin-bottom:14px")}>
            <label style={csx("flex:2;min-width:180px")}>
              <span className="muted" style={csx("font-size:12px;display:block;margin-bottom:6px")}>
                {t("Location (leave empty for all of Indonesia)")}
              </span>
              <input
                className="iq-input"
                placeholder={t("Jakarta, Surabaya, Remote...")}
                value={placement}
                onChange={(e) => setPlacement(e.target.value)}
              />
            </label>
            <label style={csx("flex:1;min-width:130px")}>
              <span className="muted" style={csx("font-size:12px;display:block;margin-bottom:6px")}>
                Jumlah hasil (maks {cap})
              </span>
              <select className="iq-select" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, ...(cap > 5 ? [10, 15, 20] : [])]
                  .filter((n) => n <= cap)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <button className="iq-btn iq-btn--primary iq-btn--block" onClick={run} disabled={busy}>
            <Icon name="ic-ai" className="ic ic-18" /> {busy ? t("Searching live openings...") : t("Find openings")}
          </button>
          <LoadingTips active={busy} compact />

          {error && (
            <p style={csx("color:var(--red-text);margin-top:12px;font-size:13px")}>{error}</p>
          )}
          {notice && (
            <p style={csx("color:var(--ink-2);margin-top:12px;font-size:13px")}>{notice}</p>
          )}

          {jobs.length > 0 && (
            <div style={csx("margin-top:16px")}>
              <div className="row" style={csx("justify-content:space-between;align-items:center;margin-bottom:8px")}>
                <b style={csx("font-size:13px")}>
                  {jobs.length} lowongan aktif
                  {dropped.dead > 0 ? ` · ${dropped.dead} tautan mati dibuang` : ""}
                  {dropped.unreputable > 0 ? ` · ${dropped.unreputable} sumber tidak tepercaya` : ""}
                </b>
                <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={() => setPicked(jobs.map(key))} disabled={importing}>
                  {t("Select all")}
                </button>
              </div>
              <div className="stack-2">
                {jobs.map((j) => (
                  <label key={key(j)} className="iq-card iq-card__pad" style={csx("display:flex;gap:10px;cursor:pointer")}>
                    <input type="checkbox" checked={picked.includes(key(j))} onChange={() => togglePick(j)} />
                    <span style={csx("flex:1;min-width:0")}>
                      <b style={csx("font-size:14px")}>{j.role}</b>
                      <span className="muted" style={csx("display:block;font-size:12.5px")}>
                        {j.company} · {j.location}
                      </span>
                      <span className="row" style={csx("gap:6px;margin-top:6px;flex-wrap:wrap")}>
                        <span className="iq-chip">{j.level}</span>
                        <span className="iq-chip iq-chip--blue">{j.companyType}</span>
                        {j.matchType === "jurusan" && <span className="iq-chip iq-chip--green">{t("names the major")}</span>}
                        {j.matchType === "relevan" && <span className="iq-chip iq-chip--yellow">{t("fits the major")}</span>}
                        <span className={"iq-chip " + (j.verified ? "iq-chip--green" : "")}>
                          {j.verified ? `${j.source} · aktif` : `${j.source} · belum terverifikasi`}
                        </span>
                      </span>
                      {j.hrContact && (
                        <span className="muted" style={csx("display:block;font-size:12px;margin-top:4px")}>
                          Kontak HR: {j.hrContact}
                        </span>
                      )}
                    </span>
                    <a
                      href={j.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="iq-btn iq-btn--ghost iq-btn--sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Icon name="ic-link" className="ic ic-16" /> {t("Open")}
                    </a>
                  </label>
                ))}
              </div>
              <div className="row" style={csx("gap:10px;margin-top:14px;flex-wrap:wrap")}>
                <button className="iq-btn iq-btn--primary" onClick={() => add(chosen)} disabled={importing || chosen.length === 0}>
                  <Icon name="ic-plus" className="ic ic-18" /> {t("Add selected ({n})", { n: chosen.length })}
                </button>
                <button className="iq-btn iq-btn--ghost" onClick={() => add(jobs)} disabled={importing}>
                  Add all ({jobs.length})
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
