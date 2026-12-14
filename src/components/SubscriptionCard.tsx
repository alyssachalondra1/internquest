"use client"

import { useState } from "react"
import Link from "next/link"
import { PromoCodeForm } from "@/components/PromoCodeForm"
import { UpgradeButton } from "@/components/UpgradeButton"
import { Icon } from "@/components/Icons"
import { csx } from "@/lib/csx"
import { fmtDate, rupiah, PLAN_PRICE, type SubPlanId } from "@/lib/plans"
import { useT } from "@/lib/i18n/client"

const PLAN_NAME: Record<string, string> = { free: "Free", plus: "Sloe Plus", pro: "Sloe Pro" }

/* Opsi upgrade di Profile. Isi mengikuti halaman harga (lib/plans + quota). */
const OPTIONS: { id: SubPlanId; name: string; perks: string[] }[] = [
  { id: "plus", name: "Sloe Plus", perks: ["100 AI actions a month", "Unlimited screenshot reads", "Unlimited members in your groups", "Portfolio builder, cover letters, HR emails"] },
  { id: "pro", name: "Sloe Pro", perks: ["300 AI actions a month", "Unlimited groups and members", "Early access to new AI features"] },
]

/* Subscription block on the Profile page (T12): what the account is on, how long
   it runs, where the AI actions come from, and a short education pop-up so the
   rules (no rebuying the same plan this month, prorated upgrades) are visible. */
export function SubscriptionCard({
  plan,
  planEndsAt,
  discountPercent,
  credits,
  dailyLeft,
  dailyLimit = 3,
  upgrade,
}: {
  plan: string
  planEndsAt: string | null
  discountPercent: number
  credits: number
  dailyLeft: number | null
  dailyLimit?: number
  /** Harga dari server (diskon akun + prorata sudah dihitung). */
  upgrade?: { checkoutLive: boolean; plus: number; pro: number }
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const isFree = plan === "free"
  const paid = !isFree
  const activePlan = paid ? (plan as SubPlanId) : null

  const status = isFree
    ? t("Upgrade available: Plus or Pro, one month at a time.")
    : activePlan === "plus"
      ? t("Upgrade to Pro any time: it starts right away and you only pay the prorated difference.")
      : t("Pro is the top plan. It stays active until the end date.")

  return (
    <div className="iq-card iq-card__pad">
      <div className="row" style={csx("justify-content:space-between;align-items:center")}>
        <h3 style={csx("margin:0")}>{t("Subscription")}</h3>
        <span className={"iq-chip " + (paid ? "iq-chip--blue" : "")}>{PLAN_NAME[plan] ?? plan}</span>
      </div>

      <div className="mt-4">
        <div className="iq-field">
          <span className="iq-field__k">{t("Plan")}</span>
          <span className="iq-field__v">{PLAN_NAME[plan] ?? plan}</span>
        </div>
        <div className="iq-field">
          <span className="iq-field__k">{t("Valid until")}</span>
          <span className="iq-field__v">{planEndsAt ? fmtDate(planEndsAt) : "-"}</span>
        </div>
        <div className="iq-field">
          <span className="iq-field__k">{t("AI Actions")}</span>
          <span className="iq-field__v">
            {isFree ? t("{n}/{limit} actions today", { n: dailyLeft ?? 0, limit: dailyLimit }) : t("{n} actions this month", { n: credits })}
          </span>
        </div>
        {discountPercent > 0 && (
          <div className="iq-field">
            <span className="iq-field__k">{t("Account discount")}</span>
            <span className="iq-field__v">{discountPercent}% off</span>
          </div>
        )}
        <div className="iq-field" style={csx("border-bottom:none")}>
          <span className="iq-field__k">{t("Status")}</span>
          <span className="iq-field__v" style={csx("max-width:60%")}>{status}</span>
        </div>
      </div>

      {activePlan !== "pro" && (
        <div className="iq-upgrade mt-4" id="upgrade">
          <h4 className="iq-upgrade__title">{t("Upgrade your plan")}</h4>
          <div className="iq-upgrade__grid">
            {OPTIONS.filter((o) => isFree || o.id === "pro").map((o) => {
              const price = upgrade ? upgrade[o.id] : PLAN_PRICE[o.id]
              const prorata = activePlan === "plus" && o.id === "pro"
              return (
                <div key={o.id} className={"iq-upgrade__opt" + (o.id === "plus" ? " is-hot" : "")}>
                  <div className="iq-upgrade__head">
                    <b>{o.name}</b>
                    <span className="iq-upgrade__price">
                      {price < PLAN_PRICE[o.id] && <s>{rupiah(PLAN_PRICE[o.id])}</s>} {rupiah(price)}
                      <small>{prorata ? " difference for the rest of the month" : " / month"}</small>
                    </span>
                  </div>
                  <ul>
                    {o.perks.map((p) => (
                      <li key={p}>{t(p)}</li>
                    ))}
                  </ul>
                  {upgrade?.checkoutLive ? (
                    <UpgradeButton
                      plan={o.id}
                      label={prorata ? t("Upgrade to Pro") : t("Choose {plan}", { plan: o.name.replace("Sloe ", "") })}
                      featured={o.id === "plus" || prorata}
                    />
                  ) : (
                    <Link className="iq-btn iq-btn--ghost iq-btn--sm" href="/pricing">
                      {t("See on the pricing page")}
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
          {upgrade?.checkoutLive && (
            <div className="row mt-3" style={csx("gap:8px;align-items:center;flex-wrap:wrap")}>
              <span className="muted" style={csx("font-size:13px;flex:1;min-width:180px")}>
                {t("Just need a few more? Top up 10 AI actions for Rp10,000. Your plan stays the same.")}
              </span>
              <UpgradeButton plan="topup" label={t("Top up 10 actions")} />
            </div>
          )}
        </div>
      )}

      {isFree && (
        <div className="mt-4">
          <PromoCodeForm loggedIn />
        </div>
      )}

      <div className="row mt-4" style={csx("gap:8px;flex-wrap:wrap")}>
        <Link className="iq-btn iq-btn--ghost iq-btn--sm" href="/pricing">
          {t("Compare all plans")}
        </Link>
        <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={() => setOpen(true)}>
          <Icon name="ic-doc" className="ic ic-16" /> {t("How subscriptions work")}
        </button>
      </div>

      {open && (
        <div className="iq-modal-scrim is-open" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="iq-modal" role="dialog" aria-label={t("How subscriptions work")} style={csx("max-width:520px")}>
            <div className="iq-modal__head">
              <h3>{t("How Sloe subscriptions work")}</h3>
              <button className="iq-modal__x" onClick={() => setOpen(false)} aria-label={t("Close")}>
                <Icon name="ic-close" className="ic ic-16" />
              </button>
            </div>
            <div className="iq-modal__body">
              <ul className="stack-3" style={csx("list-style:none;padding:0;margin:0")}>
                <li className="iq-justify">
                  <b>{t("One month, never automatic.")}</b> {t("Every purchase opens one full month. The end date is shown on this page. Renew it yourself when it gets close.")}
                </li>
                <li className="iq-justify">
                  <b>{t("The same plan cannot be bought twice in a running month.")}</b> {t("While your plan is active the button stays locked until it ends, so you never pay twice.")}
                </li>
                <li className="iq-justify">
                  <b>{t("Upgrade any time.")}</b> {t("Moving from Plus to Pro starts right away. You only pay the prorated difference for the rest of the month, and the end date stays the same.")}
                </li>
                <li className="iq-justify">
                  <b>{t("AI actions.")}</b> {t("Free gets 3 a day (reset at midnight WIB). Plus gets 100 and Pro 300 a month. A top-up of 10 actions can be added any time without changing your plan.")}
                </li>
                {discountPercent > 0 && (
                  <li className="iq-justify">
                    <b>{t("Your account discount: {n}%.", { n: discountPercent })}</b>{" "}
                    {t("The struck-through prices on the pricing page already include it, for example Plus {price} instead of Rp19.900.", { price: rupiah(Math.round(19900 * (1 - discountPercent / 100))) })}
                  </li>
                )}
              </ul>
              <div className="row" style={csx("justify-content:flex-end;margin-top:16px")}>
                <button className="iq-btn iq-btn--primary" onClick={() => setOpen(false)}>{t("Got it")}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
