import Link from "next/link"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getAuthUser } from "@/lib/supabase/user"
import { HeroMascot } from "@/components/HeroMascot"
import { EmailUpdatesCard } from "@/components/EmailUpdatesCard"
import { MascotLottie } from "@/components/MascotLottie"
import { MomoFace } from "@/components/MascotAvatar"
import { isMascot, moodOf } from "@/lib/mascot"
import { CompanyLogo } from "@/components/CompanyLogo"
import { csx } from "@/lib/csx"
import {
  accentAt,
  deadlineChip,
  fmtShort,
  fmtRange,
  guessDomain,
  externalHref,
  type Internship,
  daysUntil,
} from "@/lib/helpers"
import { touchStreak } from "@/app/actions/gamification"
import { readQuota } from "@/lib/quota"
import { syncUserPasses } from "@/lib/pass-settle"
import { getT } from "@/lib/i18n/server"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const t = await getT()
  const supabase = await createClient()
  const user = await getAuthUser()
  // Layout and page render in parallel, so this page must guard too, not rely on AppLayout's redirect.
  if (!user) redirect("/login")

  // Settle any paid-but-unnotified Midtrans order before reading the quota.
  await syncUserPasses(user.id)

  // Daily login streak (moved here from the app layout so it runs once when the
  // dashboard loads instead of on every navigation). A streak grants no actions.
  await touchStreak()

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, level, xp, streak_count, avatar_url")
    .eq("id", user.id)
    .single()

  // Asked once: only while the user has not chosen yet. Kept as its own query so the
  // dashboard still loads if the email_updates column is missing (migration 0016).
  const { data: pref, error: prefError } = await supabase
    .from("profiles")
    .select("email_updates")
    .eq("id", user.id)
    .maybeSingle()
  const askEmailUpdates = !prefError && pref != null && (pref as { email_updates?: boolean | null }).email_updates == null

  // AI actions actually available: monthly allowance + purchased top-up actions.
  const quota = await readQuota(supabase, user.id)

  const { data: internships } = await supabase
    .from("internships")
    .select("*")
    .eq("user_id", user.id)
    .neq("status", "archived")
    .neq("status", "rejected")
    .order("deadline", { ascending: true })
  const items = (internships || []) as Internship[]

  const { data: checks } = await supabase
    .from("checklist_items")
    .select("internship_id, is_done")
    .eq("user_id", user.id)
  const progressOf = (id: string) => {
    const rows = (checks || []).filter((c) => c.internship_id === id)
    const done = rows.filter((c) => c.is_done).length
    return { done, total: rows.length, pct: rows.length ? Math.round((done / rows.length) * 100) : 0 }
  }

  const level = profile?.level ?? 1
  const xp = profile?.xp ?? 0
  const target = level * 200
  const levelPct = Math.min(100, Math.round(((xp - (level - 1) * 200) / 200) * 100))
  const name = (profile?.full_name || "").split(" ")[0] || "there"

  const priority = items.filter((i) => i.deadline).slice(0, 3)
  // The moment a role is about to close is when a CV check matters most.
  const closingSoon = items.find((i) => {
    if (!i.deadline || ["applied", "screening", "test", "interview", "offer"].includes(i.status)) return false
    const days = daysUntil(i.deadline)
    return days !== null && days >= 0 && days <= 3
  })
  const closingDays = closingSoon ? Math.max(0, daysUntil(closingSoon.deadline) ?? 0) : null
  const upcoming = items.filter((i) => i.deadline && (deadlineChip(i.deadline)?.label ?? "") !== "Passed").slice(0, 4)
  const applied = items.filter((i) => ["applied", "screening", "test", "interview", "offer"].includes(i.status)).length
  const interviews = items.filter((i) => ["interview", "offer"].includes(i.status)).length

  return (
    <section className="iq-screen is-active">
      <div className="iq-hero mb-6">
        <div className="iq-hero__text">
          <p className="iq-hero__eyebrow">{t("Hi, {name}", { name })}</p>
          <h1>{t("This week")}</h1>
          <p className="iq-hero__line">
            {t("{d} deadlines, {a} in progress, {i} interviews", { d: priority.length, a: applied, i: interviews })}
          </p>
        </div>
        <MascotLottie size={168} className="iq-hero__mascot" fallback="/mascot-hero.png" />
      </div>

      {askEmailUpdates && <EmailUpdatesCard />}

      <div className="iq-callout mb-6">
        <HeroMascot src="/mascot-insight.png" size={60} />
        <div>
          <b>{t("AI Insight")}</b>
          <p className="mt-2 iq-justify">
            {t("You have saved {n} jobs, and {active} are in progress.", { n: items.length, active: applied })}{" "}
            {priority[0]
              ? t("Your nearest deadline is at {company}. Focus on finishing its checklist first.", { company: priority[0].company_name })
              : t("Add your first job to get started.")}
          </p>
          {closingSoon && closingDays !== null && (
            <p className="mt-2 iq-justify">
              <b>{closingSoon.company_name}</b>{" "}
              {closingDays === 0 ? t("closes today.") : closingDays === 1 ? t("closes in 1 day.") : t("closes in {n} days.", { n: closingDays })}{" "}
              <Link href={"/internships/" + closingSoon.id}>{t("Check your CV match score before you send it")}</Link>
              {quota.plan === "free" ? " " + t("(1 AI action).") : "."}
            </p>
          )}
        </div>
      </div>

      <div className="iq-grid iq-grid--dash">
        <div className="stack-6">
          <div className="iq-sec-title"><h3>{t("Priority Deadlines")}</h3><Link href="/internships">{t("See all")}</Link></div>
          <div className="stack-4">
            {priority.length === 0 && (
              <div className="iq-card iq-card__pad muted">{t("No deadlines yet. Add a job with the Add job button.")}</div>
            )}
            {priority.map((it, idx) => {
              const a = accentAt(idx)
              const p = progressOf(it.id)
              const chip = deadlineChip(it.deadline)
              const range = fmtRange(it.open_date, it.deadline)
              return (
                <div key={it.id} className={"iq-prio iq-prio--" + a}>
                  <div className="iq-prio__top">
                    <CompanyLogo domain={guessDomain(it.company_name)} name={it.company_name} />
                    <div style={csx("flex:1")}>
                      <div className="iq-prio__title">{it.company_name}</div>
                      <div className="iq-prio__sub">{it.role} · {it.location}</div>
                      {range && <div className="iq-range">{range}</div>}
                    </div>
                    {chip && <span className={"iq-chip " + chip.cls}>{t(chip.label)}</span>}
                  </div>
                  <div className="iq-progress"><div className="iq-progress__fill" style={csx("width:" + p.pct + "%")} /></div>
                  <div className="iq-prio__foot">
                    <span className="muted">Checklist {p.done}/{p.total}</span>
                    <div className="row" style={csx("gap:8px")}>
                      {it.source_url && (
                        <a className="iq-apply-btn" href={externalHref(it.source_url)} target="_blank" rel="noopener">{t("Apply")}</a>
                      )}
                      <Link className="iq-prio__btn" href={"/internships/" + it.id}>{t("Continue")}</Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="stack-6">
          <div className="iq-levelcard">
            {profile?.avatar_url && !isMascot(profile.avatar_url) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="Profile photo" className="iq-avatar-lg" />
            ) : (
              <div className="iq-avatar-lg iq-avatar-lg--mascot">
                <MomoFace mood={moodOf(profile?.avatar_url)} size={104} />
              </div>
            )}
            <h3 style={csx("font-size:19px")}>Level {level} · Applicant</h3>
            <div className="iq-progress mt-4 mb-4"><div className="iq-progress__fill" style={csx("width:" + levelPct + "%")} /></div>
            <div className="muted" style={csx("font-size:12px")}>{xp} / {target} XP to Level {level + 1}</div>
            <div className="iq-levelstats">
              <div><div className="big-num">{profile?.streak_count ?? 0}</div><small className="muted">{t("Day Streak")}</small></div>
              <div><div className="big-num">{quota.credits}</div><small className="muted">{t("AI Actions")}</small></div>
              <div><div className="big-num">{applied}</div><small className="muted">{t("Applied")}</small></div>
            </div>
          </div>
          <div className="iq-card iq-card__pad">
            <div className="iq-sec-title"><h3>{t("Upcoming Deadlines")}</h3><Link href="/calendar">{t("Calendar")}</Link></div>
            {upcoming.length === 0 && <p className="muted">{t("No upcoming deadlines.")}</p>}
            {upcoming.map((it) => {
              const chip = deadlineChip(it.deadline)
              const range = fmtRange(it.open_date, it.deadline)
              return (
                <div key={it.id} className="iq-dl">
                  <span className="iq-tag-dot" style={csx("background:var(--blue)")} />
                  <div style={csx("flex:1")}>
                    <div className="iq-dl__t">{it.company_name}</div>
                    <div className="iq-dl__s">{range ? t("Registration") + " " + range : t("Deadline") + " · " + fmtShort(it.deadline)}</div>
                  </div>
                  {chip && <span className={"iq-chip " + chip.cls}>{t(chip.label)}</span>}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
