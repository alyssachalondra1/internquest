/* Plan catalogue — single source for price, label and the perk line used in
   upsell copy. Client-safe on purpose: the checkout lib (server) and the
   upsell UI (client) both read it. Values mirror Decisions Log/Pricing_Strategy.md. */

export type PlanId = "plus" | "pro" | "topup"
export type SubPlanId = Exclude<PlanId, "topup">

export const PLAN_PRICE: Record<PlanId, number> = { plus: 19900, pro: 39900, topup: 10000 }
export const PLAN_PRICE_TEXT: Record<PlanId, string> = { plus: "Rp19.900", pro: "Rp39.900", topup: "Rp10.000" }
export const PLAN_LABEL: Record<PlanId, string> = {
  plus: "Sloe Plus",
  pro: "Sloe Pro",
  // The name the payment provider shows the buyer (Midtrans item name).
  topup: "Sloe Top-Up - 10 AI Actions",
}

/* USD list prices for international buyers. LOCKED 22 Nov 2026: with Polar's
   5% + $0.50 merchant-of-record fee and tax-inclusive VAT they keep a 62-81%
   margin, so they are now the final prices. */
export const PLAN_PRICE_USD: Record<PlanId, number> = { plus: 499, pro: 999, topup: 299 }
export const PLAN_PRICE_USD_TEXT: Record<PlanId, string> = { plus: "$4.99", pro: "$9.99", topup: "$2.99" }

/** One line per plan, shown at the moment a free user is stopped by a limit. */
export const PLAN_PERK: Record<SubPlanId, string> = {
  plus: "Plus Rp19.900 a month: 100 AI actions, unlimited screenshot reads, 10 groups with no member cap and the portfolio builder.",
  pro: "Pro Rp39.900 a month: 300 AI actions, unlimited groups and members.",
}

/* --- Subscription period helpers (T12) -------------------------------------
   Pure and shared by the pricing page (what is shown) and createCheckout (what
   is charged), so the two can never drift. The period is one month ending at
   `credits_reset_at`; a running period plus an upgrade charges only the
   prorated difference for the time that is left. */

const DAY_MS = 24 * 60 * 60 * 1000

/** Rupiah amounts round to the nearest Rp100 (Midtrans takes an integer). */
export function round100(n: number): number {
  return Math.round(n / 100) * 100
}

/** Fraction of the current paid month still to run (0..1); 0 once it has ended. */
export function remainingRatio(periodEnd: string | Date, now: number = Date.now()): number {
  const endMs = new Date(periodEnd).getTime()
  const start = new Date(periodEnd)
  start.setMonth(start.getMonth() - 1)
  const total = endMs - start.getTime()
  if (!Number.isFinite(endMs) || total <= 0) return 0
  return Math.min(1, Math.max(0, (endMs - now) / total))
}

/** What an upgrade from `from` to `to` costs for the rest of the month. */
export function prorataCharge(from: SubPlanId, to: SubPlanId, periodEnd: string | Date, now: number = Date.now()): number {
  const delta = PLAN_PRICE[to] - PLAN_PRICE[from]
  if (delta <= 0) return 0
  return round100(delta * remainingRatio(periodEnd, now))
}

/** A per-account discount (0..100), applied server-side only. */
export function discountPrice(amount: number, percent: number): number {
  const pct = Math.min(100, Math.max(0, Math.round(percent || 0)))
  return round100(amount * (1 - pct / 100))
}

export function rupiah(n: number): string {
  return "Rp" + n.toLocaleString("id-ID")
}

export function fmtDate(iso: string | Date): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
}

export function daysLeft(periodEnd: string | Date, now: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(periodEnd).getTime() - now) / DAY_MS))
}

/* Dev-only invariant guard: a broken formula must fail loud in development, not
   charge a wrong amount in production. Never runs in the production build. */
if (process.env.NODE_ENV !== "production") {
  const now = Date.now()
  const half = new Date(now + 15 * DAY_MS).toISOString()
  const r = remainingRatio(half, now)
  console.assert(r > 0.4 && r < 0.6, `plans: half-period ratio ≈ 0.5 (got ${r})`)
  console.assert(remainingRatio(new Date(now - DAY_MS).toISOString(), now) === 0, "plans: ended period = 0")
  const pc = prorataCharge("plus", "pro", half, now)
  console.assert(pc >= 9000 && pc <= 11000, `plans: plus→pro ~half month ≈ Rp10.000 (got ${pc})`)
  console.assert(discountPrice(19900, 50) === 10000, "plans: 50% off Rp19.900 = Rp10.000")
}
