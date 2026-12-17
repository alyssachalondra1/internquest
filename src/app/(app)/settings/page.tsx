"use client"

import { useEffect, useState } from "react"
import { Icon } from "@/components/Icons"
import { ThemeSelect } from "@/components/ThemeToggle"
import { LogoutButton } from "@/components/LogoutButton"
import { csx } from "@/lib/csx"
import { useLang, useT } from "@/lib/i18n/client"
import { storeLang, type Lang } from "@/lib/i18n/core"
import { useRouter } from "next/navigation"
import { getEmailUpdates, setEmailUpdates } from "@/app/actions/email-prefs"

function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="iq-switch">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span className="knob" />
    </label>
  )
}

const NOTIF = [
  { key: "d7", label: "Reminder 7 days before the deadline", def: true },
  { key: "d3", label: "Reminder 3 days before the deadline", def: true },
  { key: "d1", label: "Reminder 1 day before the deadline", def: true },
  { key: "d0", label: "Reminder on the deadline day", def: true },
]

export default function SettingsPage() {
  const t = useT()
  const lang = useLang()
  const router = useRouter()
  function pickLang(l: Lang) {
    if (l === lang) return
    storeLang(l)
    router.refresh()
  }
  const [notif, setNotif] = useState<Record<string, boolean>>(
    Object.fromEntries(NOTIF.map((n) => [n.key, n.def])),
  )
  const [sound, setSound] = useState(true)
  const [saved, setSaved] = useState(false)
  const [emailUpdates, setEmailUpdatesState] = useState<boolean | null>(null)
  const [emailNote, setEmailNote] = useState<string | null>(null)

  useEffect(() => {
    getEmailUpdates().then(setEmailUpdatesState).catch(() => {})
  }, [])

  // Saved at once (not with "Save settings"): consent is stored on the server.
  async function toggleEmailUpdates(v: boolean) {
    const before = emailUpdates
    setEmailUpdatesState(v)
    const r = await setEmailUpdates(v).catch(() => ({ ok: false }))
    if (r.ok) setEmailNote(v ? t("On. Thanks!") : t("Off. You won't get these emails."))
    else {
      setEmailUpdatesState(before)
      setEmailNote(t("Could not save that. Please try again."))
    }
  }

  useEffect(() => {
    try {
      setSound(localStorage.getItem("iq-sound") !== "off")
    } catch {}
  }, [])

  function save() {
    try {
      localStorage.setItem("iq-sound", sound ? "on" : "off")
    } catch {}
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <section className="iq-screen is-active">
      <div className="iq-set-grid">
        <div>
          <div className="iq-card iq-card__pad iq-set-sec">
            <div className="iq-set-head"><span className="iq-set-ic"><Icon name="ic-sun" className="ic ic-18" /></span><h3>{t("Appearance")}</h3></div>
            <div className="iq-set-row">
              <div className="iq-set-row__t"><b>{t("Theme")}</b><span>{t("System follows your device setting")}</span></div>
              <ThemeSelect />
            </div>
            <div className="iq-set-row">
              <div className="iq-set-row__t"><b>{t("App language")}</b><span>{t("Changes the language of the app and the login page.")}</span></div>
              <div className="iq-seg" role="group" aria-label={t("Language")}>
                <button type="button" className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => pickLang("en")}>English</button>
                <button type="button" className={lang === "id" ? "on" : ""} aria-pressed={lang === "id"} onClick={() => pickLang("id")}>Bahasa Indonesia</button>
              </div>
            </div>
          </div>

          <div className="iq-card iq-card__pad iq-set-sec">
            <div className="iq-set-head"><span className="iq-set-ic"><Icon name="ic-bell" className="ic ic-18" /></span><h3>{t("Notifications")}</h3></div>
            {NOTIF.map((n) => (
              <div key={n.key} className="iq-set-row">
                <div className="iq-set-row__t"><b>{t(n.label)}</b></div>
                <Switch on={notif[n.key]} onChange={(v) => { setNotif((s) => ({ ...s, [n.key]: v })); setSaved(false) }} />
              </div>
            ))}
            <div className="iq-set-row">
              <div className="iq-set-row__t">
                <b>{t("Email updates from Alyssa")}</b>
                <span>{emailNote ?? t("Check-ins and what's new at Sloe. A few emails a month at most.")}</span>
              </div>
              <Switch on={emailUpdates === true} onChange={toggleEmailUpdates} />
            </div>
          </div>

          <div className="iq-card iq-card__pad iq-set-sec">
            <div className="iq-set-head"><span className="iq-set-ic"><Icon name="ic-ai" className="ic ic-18" /></span><h3>{t("Sound & Effects")}</h3></div>
            <div className="iq-set-row">
              <div className="iq-set-row__t"><b>{t("Sound effects")}</b><span>{t("Play a sound when you earn XP, level up, and apply")}</span></div>
              <Switch on={sound} onChange={(v) => { setSound(v); setSaved(false) }} />
            </div>
          </div>
        </div>

        <div>
          <div className="iq-card iq-card__pad iq-set-sec">
            <div className="iq-set-head"><span className="iq-set-ic"><Icon name="ic-star" className="ic ic-18" /></span><h3>{t("About")}</h3></div>
            <div className="iq-set-row"><div className="iq-set-row__t"><b className="iq-wordmark">{t("Sloe")}</b><span>{t("Your AI companion for the job hunt")}</span></div><span className="iq-chip iq-chip--blue">v1.0</span></div>
          </div>

          <div className="iq-card iq-card__pad iq-set-sec">
            <div className="iq-set-head"><span className="iq-set-ic"><Icon name="ic-logout" className="ic ic-18" /></span><h3>{t("Account")}</h3></div>
            <LogoutButton />
          </div>

          <button className="iq-btn iq-btn--primary" onClick={save}>{t("Save settings")}</button>
          {saved && <span className="muted" style={csx("margin-left:12px")}>{t("Saved")}</span>}
        </div>
      </div>
    </section>
  )
}
