import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { getAuthUser } from "@/lib/supabase/user"
import { CompanyLogo } from "@/components/CompanyLogo"
import { HeroMascot } from "@/components/HeroMascot"
import { Icon } from "@/components/Icons"
import { ChecklistCard } from "@/components/ChecklistCard"
import { StatusActions } from "@/components/StatusActions"
import { MatchCard } from "@/components/MatchCard"
import { DeleteInternshipButton } from "@/components/DeleteInternshipButton"
import { csx } from "@/lib/csx"
import { guessDomain, statusMeta, fmtShort, fmtRange, externalHref, timingLabel, type Internship } from "@/lib/helpers"
import { getT } from "@/lib/i18n/server"

export const dynamic = "force-dynamic"

const STEPS = ["To Do", "Applied", "Screening", "Online Test", "Interview", "Offer"]
const STEP_BY_STATUS: Record<string, number> = {
  todo: 0,
  applied: 1,
  screening: 2,
  test: 3,
  interview: 4,
  offer: 5,
  rejected: 1,
  archived: 0,
}

export default async function DetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT()
  const { id } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect("/login")

  // Fetch the internship, profile CV flag, and checklist in parallel so opening
  // the detail page is fast instead of waiting for three sequential round-trips.
  const [itRes, profRes, checklistRes] = await Promise.all([
    supabase.from("internships").select("*").eq("id", id).eq("user_id", user.id).single(),
    supabase.from("profiles").select("cv_text").eq("id", user.id).single(),
    supabase.from("checklist_items").select("id, label, is_done").eq("internship_id", id).order("created_at", { ascending: true }),
  ])
  const it = itRes.data
  if (!it) notFound()
  const item = it as Internship
  const hasCv = !!(profRes.data as { cv_text?: string } | null)?.cv_text
  const checklist = checklistRes.data
  const rows = checklist || []
  const done = rows.filter((r) => r.is_done).length
  const current = STEP_BY_STATUS[item.status] ?? 1
  // Progress reflects the recruitment STAGE reached (Applied → Screening → ... →
  // Offer), NOT the checklist. The checklist is just a helper and no longer
  // drives this number.
  const stagePct = Math.round((current / (STEPS.length - 1)) * 100)
  const sm = statusMeta(item.status)
  const regRange = fmtRange(item.open_date, item.deadline)

  return (
    <section className="iq-screen is-active">
      <Link href="/internships" className="row muted mb-6" style={csx("font-weight:700")}>
        <Icon name="ic-back" className="ic ic-18" /> {t("Back to list")}
      </Link>
      <div className="iq-grid iq-grid--dash">
        <div className="stack-6">
          <div className="iq-card iq-card__pad">
            <div className="row-between mb-6" style={csx("align-items:flex-start;gap:12px")}>
              <div className="row">
                <CompanyLogo domain={guessDomain(item.company_name)} name={item.company_name} large />
                <div>
                  <h2 style={csx("font-size:22px")}>{item.role || t("Role")}</h2>
                  <div className="muted">{item.company_name} · {item.location || "—"}</div>
                </div>
              </div>
              <span className={"iq-chip " + sm.chip} style={csx("flex-shrink:0;white-space:nowrap;align-self:flex-start")}>{t(sm.label)}</span>
            </div>
            <div className="iq-stepper mb-6">
              {STEPS.map((label, i) => (
                <div key={label} className={"iq-step iq-step--" + i + (i < current ? " is-done" : i === current ? " is-current" : "")}>
                  <span className="iq-step__dot">{i < current ? <Icon name="ic-check" className="ic ic-16" /> : i + 1}</span>
                  <span className="iq-step__label">{t(label)}</span>
                </div>
              ))}
            </div>
            {regRange && (
              <div className="iq-field"><span className="iq-field__k">{t("Registration window")}</span><span className="iq-field__v">{regRange}</span></div>
            )}
            <div className="iq-field"><span className="iq-field__k">{t("Registration opens")}</span><span className="iq-field__v">{fmtShort(item.open_date)}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Application deadline")}</span><span className="iq-field__v">{timingLabel(item)}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Start date")}</span><span className="iq-field__v">{fmtShort(item.start_date)}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Duration")}</span><span className="iq-field__v">{item.duration_months ? item.duration_months + " months" : "—"}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Location")}</span><span className="iq-field__v">{item.location || "—"}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Employment")}</span><span className="iq-field__v">{(item.work_type || "—")}{item.is_paid ? " · Paid" : ""}</span></div>
            {item.source_url && (
              <a className="iq-btn iq-btn--blue iq-btn--block" style={csx("margin-top:14px")} href={externalHref(item.source_url)} target="_blank" rel="noopener">
                <Icon name="ic-link" className="ic ic-18" /> {t("Open application page")}
              </a>
            )}
            {item.notes && (
              <div style={csx("margin-top:12px")}><span className="muted" style={csx("font-size:12px")}>{t("Notes")}</span><p className="mt-2 iq-justify">{item.notes}</p></div>
            )}
          </div>
          <ChecklistCard internshipId={item.id} items={rows} done={done} />
        </div>
        <div className="stack-6">
          <div className="iq-card iq-card__pad">
            <div className="row mb-4"><HeroMascot src="/mascot-ai.png" size={56} /><h3>{t("AI Helper")}</h3></div>
            <p className="muted mb-4" style={csx("font-size:13px")}>{t("Draft a motivation letter, cover letter, or an email to HR — all tailored to this role and your CV, in one place.")}</p>
            <Link className="iq-btn iq-btn--primary iq-btn--block" href={"/ai?internship=" + item.id}>
              <Icon name="ic-ai" className="ic ic-18" /> {t("Generate with AI")}
            </Link>
          </div>
          <MatchCard internshipId={item.id} initialScore={item.match_score} initialReasons={item.match_reasons} hasCv={hasCv} />
          <div className="iq-card iq-card__pad">
            <h3 className="mb-4">{t("Progress")}</h3>
            <div className="center big-num" style={csx("color:var(--blue-text)")}>{stagePct}%</div>
            <div className="iq-progress mt-4"><div className="iq-progress__fill" style={csx("width:" + stagePct + "%")} /></div>
            <p className="muted center mt-2" style={csx("font-size:12px")}>{t("Stage {n} of {total}", { n: current + 1, total: STEPS.length })} · {t(STEPS[current])}</p>
            <StatusActions id={item.id} status={item.status} />
            <div className="mt-4"><DeleteInternshipButton id={item.id} name={item.company_name} /></div>
          </div>
        </div>
      </div>
    </section>
  )
}
