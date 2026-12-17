"use client"

import { useState, useTransition } from "react"
import { HeroMascot } from "@/components/HeroMascot"
import { setEmailUpdates } from "@/app/actions/email-prefs"
import { useT } from "@/lib/i18n/client"

/* Asks once, on the dashboard, whether Alyssa may email now and then. Shown only while
   profiles.email_updates is null. Both answers are stored, and Settings can change it. */
export function EmailUpdatesCard() {
  const t = useT()
  const [answer, setAnswer] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)
  const [pending, start] = useTransition()

  function choose(agree: boolean) {
    setFailed(false)
    start(async () => {
      const r = await setEmailUpdates(agree)
      if (r.ok) setAnswer(agree)
      else setFailed(true)
    })
  }

  if (answer !== null) {
    return (
      <div className="iq-callout mb-6" role="status">
        <HeroMascot src="/mascot-success.png" size={52} />
        <div>
          <b>{answer ? t("Thanks! Talk soon.") : t("Got it, no emails.")}</b>
          <p className="mt-2 muted">{t("You can change this anytime in Settings.")}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="iq-callout mb-6" role="region" aria-label={t("Email updates")}>
      <HeroMascot src="/mascot-insight.png" size={60} />
      <div style={{ flex: 1 }}>
        <b>{t("Can I email you now and then?")}</b>
        <p className="mt-2 iq-justify">
          {t("Hi, I'm Alyssa, the maker of Sloe. Once in a while I'd like to email you to ask how Sloe is working for you and share what's new. A few emails a month at most, and you can stop anytime.")}
        </p>
        <div className="row mt-4" style={{ gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="iq-btn iq-btn--primary" disabled={pending} onClick={() => choose(true)}>
            {t("Sure, email me")}
          </button>
          <button type="button" className="iq-btn iq-btn--ghost" disabled={pending} onClick={() => choose(false)}>
            {t("No thanks")}
          </button>
        </div>
        {failed && <p className="mt-2 muted">{t("Could not save that. Please try again.")}</p>}
      </div>
    </div>
  )
}
