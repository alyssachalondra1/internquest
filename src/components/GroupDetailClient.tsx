"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Icon } from "@/components/Icons"
import { CompanyLogo } from "@/components/CompanyLogo"
import { OFFICIAL_OWNER_ID } from "@/lib/official-groups"
import { GroupAddModal } from "@/components/GroupAddModal"
import { csx } from "@/lib/csx"
import { accentAt, deadlineChip, externalHref, fmtRange, fmtShort, guessDomain } from "@/lib/helpers"
import {
  ALL_CITIES,
  ALL_COMPANIES,
  ALL_MAJORS,
  cityOptionsOf,
  matchesSearch,
  PAGE_SIZE,
  companyOptionsOf,
  majorOptionsOf,
  matchesFilters,
} from "@/lib/group-tags"
import { FREE_DAILY_GROUP_SAVES, groupSaveLabel, type GroupSaveQuota } from "@/lib/group-save"
import { deleteGroup, deleteGroupInternship, leaveGroup, removeMember, saveGroupInternshipToMine } from "@/app/actions/groups"
import { useT } from "@/lib/i18n/client"

type Group = { id: string; name: string; join_code: string; owner_id: string; created_at?: string }
type Member = { user_id: string; full_name: string | null; avatar_url: string | null; joined_at: string; is_owner: boolean }
type GI = {
  id: string
  company_name: string
  role: string | null
  location: string | null
  source_url: string | null
  open_date: string | null
  deadline: string | null
  start_date: string | null
  duration_months: number | null
  notes: string | null
  added_by: string | null
  /* Migrasi 0012 — absen sebelum migrasi dijalankan. */
  major_tags?: string[] | null
  company_type?: string | null
}

export function GroupDetailClient({
  group,
  members,
  internships,
  currentUserId,
  saveQuota,
  memberCap = null,
  ownerPanel = null,
}: {
  group: Group
  members: Member[]
  internships: GI[]
  currentUserId: string
  saveQuota: GroupSaveQuota
  /* Migration 0015: members allowed on the owner's plan, null = no cap. */
  memberCap?: number | null
  /* Owner-only Group Creator Program panel, rendered by the page. */
  ownerPanel?: React.ReactNode
}) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [copied, setCopied] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [detail, setDetail] = useState<GI | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  const [quota, setQuota] = useState<GroupSaveQuota>(saveQuota)

  /* Filter Jurusan + Jenis Perusahaan (dipakai bersamaan, real-time) DAN jendela
     paginasi disimpan dalam satu state: mengganti filter mengembalikan batch ke
     halaman pertama tanpa efek samping (menghindari setState di dalam useEffect). */
  const [view, setView] = useState({
    major: ALL_MAJORS as string,
    company: ALL_COMPANIES as string,
    query: "",
    city: ALL_CITIES as string,
    visible: PAGE_SIZE,
  })
  const { major, company, query, city, visible } = view
  const setMajor = (m: string) => setView((v) => ({ ...v, major: m, visible: PAGE_SIZE }))
  const setCompany = (c: string) => setView((v) => ({ ...v, company: c, visible: PAGE_SIZE }))
  const setQuery = (q: string) => setView((v) => ({ ...v, query: q.slice(0, 80), visible: PAGE_SIZE }))
  const setCity = (c: string) => setView((v) => ({ ...v, city: c, visible: PAGE_SIZE }))
  const resetFilters = () =>
    setView({ major: ALL_MAJORS, company: ALL_COMPANIES, query: "", city: ALL_CITIES, visible: PAGE_SIZE })
  const anyFilter = major !== ALL_MAJORS || company !== ALL_COMPANIES || query.trim() !== "" || city !== ALL_CITIES
  const setVisible = (n: number | ((prev: number) => number)) =>
    setView((v) => ({ ...v, visible: typeof n === "function" ? n(v.visible) : n }))

  const isOwner = group.owner_id === currentUserId
  const nameOf = (uid: string | null) => members.find((m) => m.user_id === uid)?.full_name || "a member"

  const majors = majorOptionsOf(internships)
  const companies = companyOptionsOf(internships)
  const cities = cityOptionsOf(internships)
  const filtered = internships.filter((it) => matchesFilters(it, major, company) && matchesSearch(it, query, city))
  const shown = filtered.slice(0, visible)

  function copyCode() {
    navigator.clipboard?.writeText(group.join_code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  function removeInternship(gi: GI) {
    if (!confirm('Remove "' + gi.company_name + '" from this group?')) return
    start(async () => {
      await deleteGroupInternship(group.id, gi.id)
      router.refresh()
    })
  }

  // Copy a shared internship into the member's own private tracker (as To Do).
  // Free accounts are capped per day by the server; paid plans are unlimited.
  function saveToMine(gi: GI) {
    if (savedIds.includes(gi.id)) return
    setSavingId(gi.id)
    setSaveError(null)
    start(async () => {
      try {
        const res = await saveGroupInternshipToMine(gi)
        if (!res.ok) {
          setSaveError(res.error)
          return
        }
        setSavedIds((s) => [...s, gi.id])
        setQuota({ unlimited: res.unlimited, limit: res.unlimited ? null : FREE_DAILY_GROUP_SAVES, used: null, left: res.left })
      } finally {
        setSavingId(null)
      }
    })
  }

  function doLeave() {
    if (!confirm(t("Leave this group? You can rejoin later with the code."))) return
    start(async () => {
      await leaveGroup(group.id)
    })
  }

  function doDelete() {
    if (!confirm(t("Delete this group for everyone? This cannot be undone."))) return
    start(async () => {
      await deleteGroup(group.id)
    })
  }

  function kick(m: Member) {
    if (!confirm(t("Remove {name} from the group?", { name: m.full_name || t("this member") }))) return
    start(async () => {
      await removeMember(group.id, m.user_id)
      router.refresh()
    })
  }

  return (
    <section className="iq-screen is-active">
      <button className="iq-btn iq-btn--ghost iq-btn--sm mb-4" onClick={() => router.push("/groups")}>
        <Icon name="ic-back" className="ic ic-16" /> {t("Back to groups")}
      </button>

      <div className="iq-card iq-card__pad mb-4">
        <div className="row" style={csx("justify-content:space-between;flex-wrap:wrap;gap:12px")}>
          <div className="row">
            <span className="iq-rec__ic"><Icon name="ic-users" className="ic ic-20" /></span>
            <div>
              <h2 style={csx("margin:0")}>{group.name}</h2>
              <p className="muted" style={csx("margin:2px 0 0;font-size:13px")}>
                {t("{members} members · {jobs} shared jobs", {
                  members: memberCap != null ? `${members.length}/${memberCap}` : members.length,
                  jobs: internships.length,
                })}
              </p>
              {group.owner_id === OFFICIAL_OWNER_ID && (
                <p className="iq-official-note">
                  <Icon name="ic-pin" className="ic ic-16" />
                  {t("Official Sloe group: openings located in Indonesia, for job seekers in Indonesia.")}
                </p>
              )}
            </div>
          </div>
          <div className="row" style={csx("gap:8px")}>
            <button className="iq-code-badge" onClick={copyCode} title={t("Copy join code")}>
              <Icon name="ic-copy" className="ic ic-16" /> {copied ? t("Copied!") : group.join_code}
            </button>
            {isOwner ? (
              <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={doDelete} disabled={pending}>{t("Delete group")}</button>
            ) : (
              <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={doLeave} disabled={pending}>{t("Leave")}</button>
            )}
          </div>
        </div>
        <div className="iq-members mt-4">
          {members.map((m) => (
            <div key={m.user_id} className="iq-member">
              <span
                className="iq-member__av"
                style={m.avatar_url ? csx("background-image:url(" + m.avatar_url + ");background-size:cover;background-position:center") : undefined}
              >
                {!m.avatar_url && <Icon name="ic-user" className="ic ic-16" />}
              </span>
              <span className="iq-member__name">{m.full_name || t("Member")}{m.is_owner ? " · Owner" : ""}</span>
              {isOwner && !m.is_owner && (
                <button className="iq-member__x" onClick={() => kick(m)} title={t("Remove member")}><Icon name="ic-close" className="ic ic-16" /></button>
              )}
            </div>
          ))}
        </div>
      </div>

      {ownerPanel}

      <div className="iq-sec-title">
        <h3>{t("Shared jobs")}</h3>
        <button className="iq-btn iq-btn--primary iq-btn--sm" onClick={() => setAddOpen(true)}>
          <Icon name="ic-plus" className="ic ic-16" /> {t("Add job")}
        </button>
      </div>

      {internships.length > 0 && (
        <div className="iq-filters mb-4">
          <div className="iq-gsearch">
            <label className="iq-gsearch__q">
              <Icon name="ic-search" className="ic ic-16" />
              <input
                type="search"
                className="iq-input"
                placeholder={t("Search role or company, e.g. data analyst, Astra")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t("Search jobs in this group")}
              />
            </label>
            {cities.length > 2 && (
              <select className="iq-input iq-gsearch__city" value={city} onChange={(e) => setCity(e.target.value)} aria-label={t("Filter by city")}>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="iq-filter">
            <span className="iq-filter__k">{t("Major")}</span>
            <div className="iq-chips" role="group" aria-label={t("Filter by major")}>
              {majors.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={"iq-chip" + (m === major ? " is-on" : "")}
                  aria-pressed={m === major}
                  onClick={() => setMajor(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {companies.length > 1 && (
            <div className="iq-filter">
              <span className="iq-filter__k">{t("Company type")}</span>
              <div className="iq-chips" role="group" aria-label={t("Filter by company type")}>
                {companies.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={"iq-chip" + (c === company ? " is-on" : "")}
                    aria-pressed={c === company}
                    onClick={() => setCompany(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="iq-filter__foot">
            <span className="muted" style={csx("font-size:12px")}>
              {filtered.length} of {internships.length} jobs match
              {anyFilter && (
                <>
                  {" · "}
                  <button type="button" className="iq-link" onClick={resetFilters}>
                    {t("Clear filters")}
                  </button>
                </>
              )}
            </span>
            <span className="muted" style={csx("font-size:12px")}>
              {t(groupSaveLabel(quota))}
            </span>
          </div>
        </div>
      )}

      {saveError && (
        <div className="iq-card iq-card__pad mb-4" style={csx("display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap")}>
          <span style={csx("font-size:13px")}>{t(saveError)}</span>
          <a className="iq-btn iq-btn--primary iq-btn--sm" href="/pricing">{t("See plans")}</a>
        </div>
      )}

      {internships.length === 0 ? (
        <div className="iq-card iq-card__pad muted">{t("No shared jobs yet. Add the first one so your group can see it.")}</div>
      ) : filtered.length === 0 ? (
        <div className="iq-card iq-card__pad muted">
          {t("No jobs match that combination. Try a different major or company type.")}
        </div>
      ) : (
        <>
          <div className="iq-grid iq-grid--3">
            {shown.map((it, idx) => {
              const a = accentAt(idx)
              const chip = deadlineChip(it.deadline)
              const range = fmtRange(it.open_date, it.deadline)
              const canRemove = isOwner || it.added_by === currentUserId
              return (
                <div key={it.id} className={"iq-icard iq-icard--" + a}>
                  {canRemove && <button className="iq-card-del" title={t("Remove")} onClick={() => removeInternship(it)}><Icon name="ic-close" className="ic ic-16" /></button>}
                  {chip && (
                    <span className="iq-timechip"><Icon name="ic-clock" className="ic ic-16" /> {t(chip.label)}</span>
                  )}
                  <div className="iq-icard__top">
                    <CompanyLogo domain={guessDomain(it.company_name)} name={it.company_name} />
                    <div>
                      <div className="iq-icard__title">{it.company_name}</div>
                      <div className="iq-icard__sub">{it.role || t("Role")}</div>
                    </div>
                  </div>
                  <div className="iq-icard__meta">
                    {it.location || "-"}
                    {range ? " · " + range : it.start_date ? " · Starts " + fmtShort(it.start_date) : ""}
                    {it.duration_months ? " · " + it.duration_months + " months" : ""}
                  </div>
                  {(it.major_tags?.length || it.company_type) && (
                    <div className="iq-tags">
                      {it.company_type && <span className="iq-tag iq-tag--type">{it.company_type}</span>}
                      {(it.major_tags || []).slice(0, 3).map((tag) => (
                        <span key={tag} className="iq-tag">{tag}</span>
                      ))}
                    </div>
                  )}
                  {it.notes && <p className="muted iq-justify" style={csx("font-size:12.5px;margin:6px 0 0")}>{it.notes}</p>}
                  <div className="iq-icard__foot" style={csx("flex-wrap:wrap;gap:8px")}>
                    <span className="muted" style={csx("font-size:12px")}>{t("Added by {name}", { name: nameOf(it.added_by) })}</span>
                    <div className="row" style={csx("gap:6px")}>
                      <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={() => setDetail(it)}>
                        <Icon name="ic-doc" className="ic ic-16" /> {t("Details")}
                      </button>
                      <button
                        className="iq-btn iq-btn--primary iq-btn--sm"
                        disabled={pending || savedIds.includes(it.id)}
                        onClick={() => saveToMine(it)}
                      >
                        <Icon name="ic-plus" className="ic ic-16" /> {savedIds.includes(it.id) ? t("Saved") : savingId === it.id ? t("Saving…") : t("Save")}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {filtered.length > shown.length && (
            <div className="row" style={csx("justify-content:center;margin-top:16px")}>
              <button className="iq-btn iq-btn--ghost" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Load {Math.min(PAGE_SIZE, filtered.length - shown.length)} more ({shown.length}/{filtered.length})
              </button>
            </div>
          )}
        </>
      )}

      {detail && (
        <div className="iq-pop-scrim" onClick={() => setDetail(null)}>
          <div className="iq-modal" onClick={(e) => e.stopPropagation()}>
            <div className="iq-modal__head">
              <h3>{t("Job details")}</h3>
              <button className="iq-modal__x" onClick={() => setDetail(null)}><Icon name="ic-close" className="ic ic-16" /></button>
            </div>
            <div className="iq-modal__body">
              <div className="row mb-4">
                <CompanyLogo domain={guessDomain(detail.company_name)} name={detail.company_name} large />
                <div>
                  <h2 style={csx("font-size:20px;margin:0")}>{detail.role || t("Role")}</h2>
                  <div className="muted">{detail.company_name} · {detail.location || "—"}</div>
                </div>
              </div>
              {detail.company_type && (
                <div className="iq-field"><span className="iq-field__k">{t("Company type")}</span><span className="iq-field__v">{detail.company_type}</span></div>
              )}
              {(detail.major_tags?.length ?? 0) > 0 && (
                <div className="iq-field"><span className="iq-field__k">{t("Major")}</span><span className="iq-field__v">{(detail.major_tags || []).join(", ")}</span></div>
              )}
              <div className="iq-field"><span className="iq-field__k">{t("Registration window")}</span><span className="iq-field__v">{fmtRange(detail.open_date, detail.deadline) || "—"}</span></div>
              <div className="iq-field"><span className="iq-field__k">{t("Registration opens")}</span><span className="iq-field__v">{fmtShort(detail.open_date)}</span></div>
              <div className="iq-field"><span className="iq-field__k">{t("Application deadline")}</span><span className="iq-field__v">{fmtShort(detail.deadline)}</span></div>
              <div className="iq-field"><span className="iq-field__k">{t("Start date")}</span><span className="iq-field__v">{fmtShort(detail.start_date)}</span></div>
              <div className="iq-field"><span className="iq-field__k">{t("Duration")}</span><span className="iq-field__v">{detail.duration_months ? detail.duration_months + " months" : "—"}</span></div>
              <div className="iq-field"><span className="iq-field__k">{t("Location")}</span><span className="iq-field__v">{detail.location || "—"}</span></div>
              {detail.notes && (
                <div style={csx("margin-top:12px")}><span className="muted" style={csx("font-size:12px")}>{t("Notes")}</span><p className="mt-2 iq-justify">{detail.notes}</p></div>
              )}
              <span className="muted" style={csx("display:block;margin-top:12px;font-size:12px")}>{t("Added by {name}", { name: nameOf(detail.added_by) })}</span>
              <div className="row mt-6" style={csx("gap:10px;flex-wrap:wrap")}>
                {detail.source_url && (
                  <a className="iq-btn iq-btn--blue" href={externalHref(detail.source_url)} target="_blank" rel="noopener">
                    <Icon name="ic-link" className="ic ic-18" /> {t("Open application page")}
                  </a>
                )}
                <button
                  className="iq-btn iq-btn--primary"
                  disabled={pending || savedIds.includes(detail.id)}
                  onClick={() => saveToMine(detail)}
                >
                  <Icon name="ic-plus" className="ic ic-18" /> {savedIds.includes(detail.id) ? t("Saved to your list") : t("Save to my list")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <GroupAddModal groupId={group.id} open={addOpen} onClose={() => setAddOpen(false)} onAdded={() => router.refresh()} />
    </section>
  )
}
