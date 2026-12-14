"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { Icon } from "@/components/Icons"
import { StatIcon } from "@/components/StatIcon"
import { AddInternshipModal } from "@/components/AddInternshipModal"
import { JobFinderModal } from "@/components/JobFinderModal"
import { LevelUpCelebration } from "@/components/LevelUpCelebration"
import { AchievementPopup } from "@/components/AchievementPopup"
import { ReviewPrompt } from "@/components/ReviewPrompt"
import { AttributionSync } from "@/components/AttributionSync"
import { UgcCampaignBanner } from "@/components/UgcCampaignBanner"
import { createClient } from "@/lib/supabase/client"
import { MomoFace } from "@/components/MascotAvatar"
import { ThemeButton } from "@/components/ThemeToggle"
import { isMascot, moodOf } from "@/lib/mascot"
import { csx } from "@/lib/csx"
import { useT } from "@/lib/i18n/client"

export type ProfileStats = {
  full_name: string | null
  level: number
  xp: number
  aiActions: number
  aiActionsLabel?: string
  streak_count: number
  avatar_url: string | null
}

const NAV = [
  { href: "/dashboard", icon: "ic-dashboard", label: "Dashboard" },
  { href: "/internships", icon: "ic-list", label: "Jobs" },
  { href: "/calendar", icon: "ic-calendar", label: "Calendar" },
  { href: "/ai", icon: "ic-ai", label: "AI Assistant" },
  { href: "/achievements", icon: "ic-trophy", label: "Achievements" },
  { href: "/groups", icon: "ic-users", label: "Groups" },
]
const NAV_ACCOUNT = [
  { href: "/profile", icon: "ic-user", label: "Profile" },
  { href: "/settings", icon: "ic-settings", label: "Settings" },
]
const MOBILE_NAV = [
  { href: "/internships", icon: "ic-list", label: "Jobs" },
  { href: "/groups", icon: "ic-users", label: "Groups" },
  { href: "/dashboard", icon: "ic-dashboard", label: "Home" },
  { href: "/calendar", icon: "ic-calendar", label: "Calendar" },
  { href: "/ai", icon: "ic-ai", label: "AI" },
]

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/internships": "Jobs",
  "/calendar": "Calendar",
  "/ai": "AI Assistant",
  "/achievements": "Achievements",
  "/groups": "Groups",
  "/profile": "Profile",
  "/settings": "Settings",
}

export function AppShell({
  profile,
  internshipCount,
  achievementCount = 0,
  newAchievements = [],
  children,
}: {
  profile: ProfileStats
  internshipCount: number
  achievementCount?: number
  newAchievements?: string[]
  children: React.ReactNode
}) {
  const t = useT()
  const pathname = usePathname()
  const router = useRouter()
  const [addOpen, setAddOpen] = useState(false)
  const [finderOpen, setFinderOpen] = useState(false)

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/")
  const title =
    TITLES[pathname] ||
    (pathname.startsWith("/internships/")
      ? "Job detail"
      : pathname.startsWith("/groups/")
      ? "Group"
      : "Sloe")
  const name = profile.full_name || t("You")
  const lvTarget = profile.level * 200
  const lvPct = Math.min(100, Math.max(0, Math.round(((profile.xp - (profile.level - 1) * 200) / 200) * 100)))

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  const navItem = (item: { href: string; icon: string; label: string }, badge?: number) => (
    <Link
      key={item.href}
      href={item.href}
      className={"iq-nav__item" + (isActive(item.href) ? " is-active" : "")}
    >
      <Icon name={item.icon} />
      <span style={csx("flex:1")}>{t(item.label)}</span>
      {badge ? <span className="iq-nav__badge">{badge}</span> : null}
    </Link>
  )

  return (
    <div className="iq-app">
      <aside className="iq-sidebar">
        <div className="iq-logo">
          <span className="iq-brand">Sl<i>oe</i></span>
        </div>
        <nav className="iq-nav">
          {navItem(NAV[0])}
          {navItem(NAV[1], internshipCount)}
          {navItem(NAV[2])}
          {navItem(NAV[3])}
          {navItem(NAV[4], achievementCount)}
          {navItem(NAV[5])}
          <div className="iq-nav__label">{t("Account")}</div>
          {navItem(NAV_ACCOUNT[0])}
          {navItem(NAV_ACCOUNT[1])}
        </nav>
        <Link href="/profile" className="iq-usermini">
          <div
            className="iq-usermini__av"
            style={
              profile.avatar_url && !isMascot(profile.avatar_url)
                ? { backgroundImage: `url(${profile.avatar_url})`, backgroundSize: "cover", backgroundPosition: "center" }
                : undefined
            }
          >
            {(!profile.avatar_url || isMascot(profile.avatar_url)) && (
              <MomoFace mood={moodOf(profile.avatar_url)} size={36} />
            )}
          </div>
          <div className="iq-usermini__meta">
            <b>{name}</b>
            <span>Lv {profile.level} · Applicant</span>
          </div>
        </Link>
        <button className="iq-nav__item iq-signout" onClick={signOut} title={t("Log out")}>
          <Icon name="ic-logout" /> <span style={csx("flex:1")}>{t("Log out")}</span>
        </button>
      </aside>

      <main className="iq-main">
        <header className="iq-topbar">
          <div className="iq-topbar__title">{t(title)}</div>
          <span className="iq-stat-pill" style={csx("color:#FF7A3D;background:rgba(255,122,61,.14);border-color:transparent")}>
            <StatIcon name="streak" />
            <span style={csx("color:var(--ink)")}>{profile.streak_count}</span>
          </span>
          <span className="iq-stat-pill iq-stat-pill--keep" style={csx("color:#F0B400;background:var(--yellow-15);border-color:transparent")}>
            <StatIcon name="xp" />
            <span style={csx("color:var(--ink)")}>{profile.xp} XP</span>
          </span>
          <span className="iq-stat-pill" style={csx("color:var(--blue);background:var(--blue-15);border-color:transparent")}>
            <StatIcon name="actions" />
            <span style={csx("color:var(--ink)")}>{profile.aiActionsLabel ?? profile.aiActions}</span>
          </span>
          <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={() => setFinderOpen(true)} title={t("Find internships with AI")}>
            <Icon name="ic-ai" className="ic ic-18" /> <span className="iq-btn__text">{t("Job Finder")}</span>
            <span className="iq-chip iq-chip--blue">{t("BETA")}</span>
          </button>
          <button className="iq-btn iq-btn--primary" onClick={() => setAddOpen(true)}>
            <Icon name="ic-plus" className="ic ic-18" /> <span className="iq-btn__text">{t("Add job")}</span>
          </button>
          <ThemeButton />
          <Link
            href="/profile"
            className="iq-lvlmini"
            title={"Level " + profile.level + " · " + profile.xp + "/" + lvTarget + " XP"}
          >
            <span className="iq-lvlmini__lv">Lv {profile.level}</span>
            <span className="iq-lvlmini__track"><i style={csx("width:" + lvPct + "%")} /></span>
          </Link>
          <Link href="/profile" className="iq-topbar__av" aria-label={t("Profile")}>
            {profile.avatar_url && !isMascot(profile.avatar_url) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="Profile photo" />
            ) : (
              <MomoFace mood={moodOf(profile.avatar_url)} size={34} />
            )}
          </Link>
        </header>
        <div className="iq-content">
          <UgcCampaignBanner />
          {children}
        </div>
      </main>

      <nav className="iq-botnav">
        {MOBILE_NAV.map((m) => (
          <Link key={m.href} href={m.href} className={isActive(m.href) ? "is-active" : ""}>
            <Icon name={m.icon} />
            <span>{t(m.label)}</span>
          </Link>
        ))}
      </nav>

      <LevelUpCelebration level={profile.level} />
      <AchievementPopup achievements={newAchievements} />
      <ReviewPrompt profileName={profile.full_name} />
      <AttributionSync />
      <AddInternshipModal open={addOpen} onClose={() => setAddOpen(false)} />
      <JobFinderModal open={finderOpen} onClose={() => setFinderOpen(false)} />
    </div>
  )
}
