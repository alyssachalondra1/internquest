import Link from "next/link"
import { headers } from "next/headers"
import "../public.css"
import { Mascot } from "@/components/Mascot"
import { UpgradeButton } from "@/components/UpgradeButton"
import { PromoCodeForm } from "@/components/PromoCodeForm"
import { PublicMotion } from "@/components/public/PublicMotion"
import { PublicFooter, PublicNav } from "@/components/public/PublicChrome"
import { createClient } from "@/lib/supabase/server"
import { readQuota, planCredits } from "@/lib/quota"
import { isConfigured, paymentChannelLabels, paymentChannelsTextEn } from "@/lib/midtrans"
import { syncUserPasses } from "@/lib/pass-settle"
import { PLAN_PRICE, PLAN_PRICE_USD_TEXT, prorataCharge, discountPrice, rupiah, fmtDate, daysLeft, type SubPlanId } from "@/lib/plans"
import { polarConfigured } from "@/lib/polar"
import { UGC_TIERS } from "@/lib/ugc"

export const metadata = {
  title: "Pricing",
  description:
    "Sloe is free to start. Plus and Pro add AI actions, groups and the portfolio builder for the months you apply the most.",
}

type Plan = {
  name: string
  idr: string
  usd: string
  cadence: string
  blurb: string
  cta: string
  href: string
  featured?: boolean
  features: string[]
  planId?: SubPlanId
}

/* Plan contents follow lib/plans.ts, lib/quota.ts and group_plan_limits (0004). */
const PLANS: Plan[] = [
  {
    name: "Free",
    idr: "Rp0",
    usd: "$0",
    cadence: "forever",
    blurb: "For your first handful of applications.",
    cta: "Start free",
    href: "/login?mode=signup",
    features: [
      "3 AI actions a day, refilled at midnight WIB",
      "3 automatic poster reads a day",
      "Create 2 groups, join up to 3",
      "Up to 10 members in each group you create",
      "Save 10 group jobs a day",
      "Unlimited job list, calendar and checklists",
      "CV match score on every role",
    ],
  },
  {
    name: "Plus",
    idr: "Rp19.900",
    usd: PLAN_PRICE_USD_TEXT.plus,
    planId: "plus",
    cadence: "per month",
    blurb: "For the month you are applying seriously.",
    cta: "Choose Plus",
    href: "/login?mode=signup&plan=plus",
    featured: true,
    features: [
      "100 AI actions a month",
      "Unlimited screenshot reads",
      "Create 10 groups, join up to 30, no member cap",
      "Unlimited group job saves",
      "Portfolio builder",
      "Cover letters and HR emails from your CV",
    ],
  },
  {
    name: "Pro",
    idr: "Rp39.900",
    usd: PLAN_PRICE_USD_TEXT.pro,
    planId: "pro",
    cadence: "per month",
    blurb: "For a full search across several tracks at once.",
    cta: "Choose Pro",
    href: "/login?mode=signup&plan=pro",
    features: [
      "300 AI actions a month",
      "Unlimited screenshot reads",
      "Unlimited groups",
      "Unlimited group job saves",
      "Portfolio builder",
      "Early access to new AI features",
    ],
  },
]

const COMPARE: { k: string; free: string | boolean; plus: string | boolean; pro: string | boolean }[] = [
  { k: "AI actions", free: "3 a day", plus: "100 a month", pro: "300 a month" },
  { k: "Poster and screenshot reads", free: "3 a day", plus: "Unlimited", pro: "Unlimited" },
  { k: "Groups you can create", free: "2", plus: "10", pro: "Unlimited" },
  { k: "Groups you can join", free: "3", plus: "30", pro: "Unlimited" },
  { k: "Members in each group you create", free: "10", plus: "Unlimited", pro: "Unlimited" },
  { k: "Group job saves", free: "10 a day", plus: "Unlimited", pro: "Unlimited" },
  { k: "Job list, calendar, checklists", free: true, plus: true, pro: true },
  { k: "CV match score", free: true, plus: true, pro: true },
  { k: "Portfolio builder", free: false, plus: true, pro: true },
  { k: "Cover letters and HR emails", free: false, plus: true, pro: true },
  { k: "Early access to new AI features", free: false, plus: false, pro: true },
]

function questions(payText: string) {
  return [
    {
      q: "What counts as an AI action?",
      a: "Anything Sloe does with an AI model: reading a poster or screenshot, scoring your CV against a role, drafting a letter or email, and AI Job Finder searches. Opening your job list and ticking a checklist never uses one.",
    },
    {
      q: "Can I stay on Free?",
      a: "Yes. Free keeps the full tracker, calendar and checklists with no limits. Only AI actions are capped, and they refill every day at midnight WIB.",
    },
    {
      q: "How do I pay?",
      a: `In Indonesia, pay with ${payText}. From outside Indonesia, pay in US dollars by card, Apple Pay or Google Pay. Your plan starts as soon as the payment clears, and the month runs from that moment. You can also top up AI actions without changing your plan.`,
    },
    {
      q: "Does it auto-renew?",
      a: "No. Every purchase covers one month and there is no automatic charge. When it ends, your account goes back to Free and all your data stays.",
    },
    {
      q: "I already have a plan. Can I buy again this month?",
      a: "A running plan cannot be bought twice in the same month, so you never pay double. You can upgrade to a higher plan any time. It activates right away and you only pay the prorated difference for the rest of the month, without changing the end date.",
    },
    {
      q: "Is there a way to get Plus without paying?",
      a: `Two ways. Use a promo code below, or join the creator campaign: post about Sloe and pass ${UGC_TIERS[0].minViews.toLocaleString("en-US")} views for ${UGC_TIERS[0].reward}. Claim it from your Profile.`,
    },
    {
      q: "Can I earn money from a group?",
      a: "Yes, through the Group Creator Program. When a group you created reaches 50, 150 or 500 active members, you can claim Rp25.000, Rp75.000 or Rp250.000 in total from the group page. Free groups hold up to 10 members, so a growing group needs Plus or Pro.",
    },
    {
      q: "What if it is not for me?",
      a: "Ask for a refund within 14 days while fewer than 10 AI actions have been used. Email support@sloe.my.id with your account email and order number.",
    },
  ]
}

function Cell({ v, hot }: { v: string | boolean; hot?: boolean }) {
  const cls = (hot ? "is-hot " : "") + (v === true ? "is-yes" : v === false ? "is-no" : "")
  return (
    <td className={cls.trim() || undefined}>
      {v === true ? <span aria-label="Included">✓</span> : v === false ? <span aria-label="Not included">–</span> : v}
    </td>
  )
}

export default async function Pricing({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string; paid?: string; promo?: string }>
}) {
  const sp = await searchParams
  const h = await headers()
  // Vercel sets x-vercel-ip-country; ?currency= lets a VPN user override it.
  const country = (h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry") ?? "").toUpperCase()
  const currency: "IDR" | "USD" =
    sp.currency === "USD" ? "USD" : sp.currency === "IDR" ? "IDR" : country && country !== "ID" ? "USD" : "IDR"
  const usd = currency === "USD"
  const polarLive = polarConfigured()
  const payText = paymentChannelsTextEn()
  const payChips = paymentChannelLabels()
  const promoCode = (sp.promo ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32)

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  /* Coming back from Midtrans, or just opening the page: bring any pending order
     up to date against Midtrans before reading the quota, so a plan bought while
     the GoPay/QRIS screen was closed activates on this render. Idempotent. */
  const justPaid = sp.paid === "1"
  if (user) await syncUserPasses(user.id)

  const quota = user ? await readQuota(supabase, user.id) : null
  const allowance = quota ? planCredits(quota.plan) : 0
  const totalAllowance = allowance + (quota?.topup ?? 0)
  const usedPct =
    quota && totalAllowance > 0
      ? Math.min(100, Math.max(0, Math.round(((totalAllowance - quota.credits) / totalAllowance) * 100)))
      : 0
  const checkoutLive = isConfigured()

  const planActive = !!quota && quota.plan !== "free"
  const activePlan = planActive && quota ? (quota.plan as SubPlanId) : null
  const endsAt = quota?.planEndsAt ?? null

  /* Per-account strikethrough price. Read separately so the page still renders
     before migration 0010 lands. Applied server-side in createCheckout too. */
  let discountPercent = 0
  if (user) {
    try {
      const { data } = await supabase.from("profiles").select("discount_percent").eq("id", user.id).single()
      discountPercent = Math.min(100, Math.max(0, Math.round(Number((data as { discount_percent?: number } | null)?.discount_percent ?? 0) || 0)))
    } catch {}
  }

  /* The IDR price a logged-in buyer sees: a prorated difference when upgrading
     mid-month, else the list price, with the account discount applied last.
     Null means "show the public listed price" (Free plan, logged out, active). */
  type CardPrice = { amount: number; strike?: number; note?: string }
  function cardPrice(planId: SubPlanId | undefined): CardPrice | null {
    if (!planId || usd || !user || !checkoutLive || activePlan === planId) return null
    if (activePlan && activePlan !== "pro" && planId === "pro") {
      return {
        amount: discountPrice(prorataCharge("plus", "pro", endsAt!), discountPercent),
        strike: PLAN_PRICE.pro,
        note: `Upgrade from Plus · ${daysLeft(endsAt!)} days left, pay only the difference`,
      }
    }
    const base = PLAN_PRICE[planId]
    const amount = discountPrice(base, discountPercent)
    return discountPercent > 0 ? { amount, strike: base, note: `Account discount ${discountPercent}%` } : { amount }
  }

  function Cta({ p }: { p: Plan }) {
    const cls = "slp-btn slp-btn--full " + (p.featured ? "" : "slp-btn--white")
    const off = (text: string) => (
      <span className={"slp-btn slp-btn--full slp-btn--white"} aria-disabled="true">
        {text}
      </span>
    )
    if (p.name === "Free") {
      return (
        <Link className={cls} href={user ? "/dashboard" : p.href}>
          {user ? "Open dashboard" : p.cta}
        </Link>
      )
    }
    if (usd) {
      if (p.planId && polarLive && user) {
        if (activePlan === p.planId) return off(`Active${endsAt ? ` until ${fmtDate(endsAt)}` : ""}`)
        if (activePlan) return off("Wait for the current period to end")
        return (
          <div className="slp-checkout">
            <UpgradeButton plan={p.planId} label={p.cta} featured={p.featured} provider="polar" />
          </div>
        )
      }
      if (user) return off("Card payments open soon")
      return (
        <Link className={cls} href="/login?mode=signup">
          Sign up to pay by card
        </Link>
      )
    }
    if (!user || !checkoutLive) {
      return (
        <Link className={cls} href={p.href}>
          {p.cta}
        </Link>
      )
    }
    if (activePlan === p.planId) return off(`Active${endsAt ? ` until ${fmtDate(endsAt)}` : ""}`)
    if (activePlan === "pro") return off("Lower than your plan")
    return (
      <div className="slp-checkout">
        <UpgradeButton
          plan={p.planId ?? "plus"}
          label={activePlan === "plus" && p.planId === "pro" ? "Upgrade to Pro" : p.cta}
          featured={p.featured}
        />
      </div>
    )
  }

  return (
    <main className="slp" id="slp-pricing">
      <PublicMotion rootId="slp-pricing" />

      <header className="slp-hero" data-bg="#ffe9f7" data-bg-dark="#1c1229">
        <div className="slp-wrap">
          <PublicNav loggedIn={!!user} current="pricing" />
          <div className="slp-hgrid slp-hgrid--price">
            <div data-rv>
              <span className="slp-tag">Plans</span>
              <h1>Pay only for the months you are applying hard.</h1>
              <p className="slp-hero__sub">
                Every plan keeps the same tracker. What changes is how much AI help you can lean on while you apply, and how
                many groups you can run with friends.
              </p>
              <p className="slp-note">
                {usd
                  ? "Prices in US dollars. One month at a time, no auto-renew."
                  : "Prices in rupiah. One month at a time, no auto-renew."}
              </p>
              <div className="slp-cur" role="group" aria-label="Currency">
                <Link href="/pricing?currency=IDR" aria-current={usd ? undefined : "page"}>
                  IDR
                </Link>
                <Link href="/pricing?currency=USD" aria-current={usd ? "page" : undefined}>
                  USD
                </Link>
              </div>
              {quota && (
                <div className="slp-meter">
                  <div className="slp-meter__head">
                    <span>AI actions left · {quota.plan === "free" ? "Free" : quota.plan === "plus" ? "Plus" : "Pro"}</span>
                    <span>
                      {quota.credits} / {totalAllowance}
                    </span>
                  </div>
                  <div className="slp-meter__bar">
                    <i style={{ width: usedPct + "%" }} />
                  </div>
                </div>
              )}
            </div>
            <div data-rv>
              <div className="slp-hero__momo">
                <Mascot src="/mascot-success.png" fluid priority alt="Momo waving" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="slp-sec" id="paket" data-bg="#fff6e8" data-bg-dark="#1d1426">
        <div className="slp-wrap">
          {justPaid && user && (
            <div className="slp-paid" role="status">
              <b>{planActive ? "Payment received. " : "Checking your payment. "}</b>
              {planActive
                ? `${quota!.plan.toUpperCase()} is active with ${planCredits(quota!.plan)} AI actions this month.`
                : "Midtrans is still confirming your payment. Reload this page in a moment. Your plan activates by itself once the payment clears."}
            </div>
          )}
          <div className="slp-plans">
            {PLANS.map((p) => {
              const cp = cardPrice(p.planId)
              return (
                <article key={p.name} className={"slp-plan" + (p.featured ? " slp-plan--hot" : "")} data-rv>
                  {p.featured && <span className="slp-plan__pill">Most picked</span>}
                  <h3>{p.name}</h3>
                  <p className="slp-plan__for">{p.blurb}</p>
                  <div className="slp-price">
                    {cp?.strike ? <s>{rupiah(cp.strike)}</s> : null}
                    {cp ? rupiah(cp.amount) : usd ? p.usd : p.idr}
                    <small>{p.cadence}</small>
                  </div>
                  {cp?.note && <p className="slp-plan__pnote">{cp.note}</p>}
                  <ul>
                    {p.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <div className="slp-plan__cta">
                    <Cta p={p} />
                  </div>
                </article>
              )
            })}
          </div>

          <div className="slp-topup" data-rv>
            <div>
              <h3>Need a few more AI actions?</h3>
              <p>Top up 10 AI actions. They do not expire at the end of the month and never change your plan.</p>
            </div>
            <div className="slp-topup__right">
              <span className="slp-topup__price">{usd ? PLAN_PRICE_USD_TEXT.topup : "Rp10.000"}</span>
              {usd ? (
                polarLive && user ? (
                  <div className="slp-checkout">
                    <UpgradeButton plan="topup" label="Top up 10 actions" provider="polar" />
                  </div>
                ) : user ? (
                  <span className="slp-btn slp-btn--tint" aria-disabled="true">
                    Card payments open soon
                  </span>
                ) : (
                  <Link className="slp-btn slp-btn--tint" href="/login?mode=signup">
                    Sign up to pay by card
                  </Link>
                )
              ) : user && checkoutLive ? (
                <div className="slp-checkout">
                  <UpgradeButton plan="topup" label="Top up 10 actions" />
                </div>
              ) : (
                <Link className="slp-btn slp-btn--tint" href="/login?mode=signup">
                  Start on Free
                </Link>
              )}
            </div>
          </div>

          <div className="slp-topup slp-promo" data-rv>
            <PromoCodeForm loggedIn={!!user} initialCode={promoCode} />
          </div>

          <p className="slp-legal">
            {usd
              ? "Orders in US dollars are processed by Polar as Merchant of Record, including tax, receipts and refunds. Cards, Apple Pay and Google Pay accepted. "
              : checkoutLive
                ? `Pay with ${payText}. Your plan starts as soon as the payment clears, and the month runs from that moment. `
                : "Rupiah payments open soon. Start on Free, your account stays when paid plans open. "}
            Billing questions or refund requests: <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>. Prepaid, no
            auto-renew. <Link href="/refund">Refund policy</Link> · <Link href="/terms">Terms of Service</Link>
          </p>
        </div>
      </section>

      <section className="slp-sec" data-bg="#f3e6ff" data-bg-dark="#1b1430">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Compare at a glance</h2>
            <p>The tracker is the same everywhere. Limits are what grow.</p>
          </div>
          <div className="slp-cmp" data-rv>
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Feature</span>
                  </th>
                  <th scope="col">Free</th>
                  <th scope="col" className="is-hot">
                    Plus
                  </th>
                  <th scope="col">Pro</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.k}>
                    <td>{r.k}</td>
                    <Cell v={r.free} />
                    <Cell v={r.plus} hot />
                    <Cell v={r.pro} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="slp-sec" data-bg="#e6f1ff" data-bg-dark="#131a2c">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>How you pay</h2>
            <p>Your plan starts as soon as the payment clears. The month runs from that moment.</p>
          </div>
          <div className="slp-pay">
            <div className="slp-box" data-rv>
              <h3>In Indonesia</h3>
              <p>Pay in rupiah through Midtrans with the methods you already use.</p>
              <div className="slp-chips">
                {payChips.map((c) => (
                  <span key={c} className="slp-chip">
                    {c}
                  </span>
                ))}
              </div>
            </div>
            <div className="slp-box" data-rv>
              <h3>From anywhere else</h3>
              <p>Pay in US dollars. Polar handles tax, receipts and refunds.</p>
              <div className="slp-chips">
                <span className="slp-chip">Card</span>
                <span className="slp-chip">Apple Pay</span>
                <span className="slp-chip">Google Pay</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="slp-sec" data-bg="#fff4cf" data-bg-dark="#221a16">
        <div className="slp-wrap slp-split">
          <div data-rv>
            <span className="slp-tag">Creator campaign</span>
            <h2>Not ready to pay? Post about Sloe.</h2>
            <p>
              Make an honest video, photo or thread about using Sloe. Pass {UGC_TIERS[0].minViews.toLocaleString("en-US")} views
              and claim {UGC_TIERS[0].reward} from your Profile. Up to {UGC_TIERS[UGC_TIERS.length - 1].reward} at{" "}
              {UGC_TIERS[UGC_TIERS.length - 1].minViews.toLocaleString("en-US")} views.
            </p>
            <Link className="slp-btn" href="/#kampanye">
              See the campaign rules
            </Link>
          </div>
          <div data-rv>
            <div className="slp-campaign__art">
              <Mascot src="/mascot-quest.png" fluid alt="" />
            </div>
          </div>
        </div>
      </section>

      <section className="slp-sec" id="faq" data-bg="#e8f9ee" data-bg-dark="#13221b">
        <div className="slp-wrap slp-fgrid">
          <div data-rv>
            <h2>Questions people ask before paying</h2>
            <div className="slp-fgrid__momo">
              <Mascot src="/mascot-insight.png" fluid alt="" />
            </div>
          </div>
          <div className="slp-qa">
            {questions(payText).map((q, i) => (
              <details key={q.q} open={i === 0} data-rv>
                <summary>{q.q}</summary>
                <p>{q.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="slp-end" data-bg="#ffe6f6" data-bg-dark="#1f1129">
        <div className="slp-end__card slp-hangcard" data-rv>
          <div className="slp-hang" aria-hidden="true">
            <Mascot src="/welcomee.png" fluid alt="" />
          </div>
          <h2>Start free. Upgrade when it counts.</h2>
          <p>No card needed for Free. Momo already saved you a seat on the beanbag.</p>
          <div className="slp-ends">
            <Link className="slp-btn" href={user ? "/dashboard" : "/login?mode=signup"}>
              {user ? "Open dashboard" : "Start free"}
            </Link>
            <Link className="slp-btn slp-btn--tint" href="/">
              Back to home
            </Link>
          </div>
        </div>
        <PublicFooter />
      </div>
    </main>
  )
}
