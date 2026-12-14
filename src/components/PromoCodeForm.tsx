"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { redeemPromoCode } from "@/app/actions/promo"
import { fmtDate } from "@/lib/plans"
import { csx } from "@/lib/csx"
import { useT } from "@/lib/i18n/client"

/* Promo code box (KOL, ambassador and trial codes). Shown on Pricing and in
   the Subscription card. A code in the URL (?promo=KODE) is pre-filled. */
export function PromoCodeForm({ loggedIn, initialCode = "" }: { loggedIn: boolean; initialCode?: string }) {
  const t = useT()
  const router = useRouter()
  const [code, setCode] = useState(initialCode)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null)

  if (!loggedIn) {
    const next = initialCode ? `/pricing?promo=${encodeURIComponent(initialCode)}` : "/pricing"
    return (
      <div className="iq-promo">
        <p className="muted" style={csx("margin:0;font-size:13px")}>
          {initialCode
            ? t("Have a promo code ({code})? Create a free account first, then come back to this page to use it.", { code: initialCode })
            : t("Have a promo code? Create a free account first, then come back to this page to use it.")}
        </p>
        <Link className="iq-btn iq-btn--ghost iq-btn--sm" href={"/login?mode=signup&next=" + encodeURIComponent(next)}>
          {t("Sign up free")}
        </Link>
      </div>
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const res = await redeemPromoCode(code)
      if (res.ok) {
        const planName = res.plan === "pro" ? "Sloe Pro" : "Sloe Plus"
        setMsg({ tone: "ok", text: t("{plan} is active until {date}.", { plan: planName, date: res.until ? fmtDate(res.until) : t("the end of the promo") }) })
        router.refresh()
      } else {
        setMsg({ tone: "err", text: res.message })
      }
    } catch {
      setMsg({ tone: "err", text: t("The promo code cannot be used right now. Try again in a moment.") })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="iq-promo" onSubmit={submit}>
      <label className="iq-promo__label" htmlFor="promo-code">
        {t("Promo code")}
      </label>
      <div className="iq-promo__row">
        <input
          id="promo-code"
          className="iq-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={t("e.g. SLOE30")}
          autoComplete="off"
          maxLength={32}
        />
        <button className="iq-btn iq-btn--primary iq-btn--sm" type="submit" disabled={busy || code.trim().length < 3}>
          {busy ? t("Checking...") : t("Apply")}
        </button>
      </div>
      {msg && (
        <p role="status" className={"iq-promo__msg " + (msg.tone === "ok" ? "is-ok" : "is-err")}>
          {msg.text}
        </p>
      )}
    </form>
  )
}
