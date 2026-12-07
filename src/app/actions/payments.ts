"use server"

import { createClient as createAdmin, type SupabaseClient } from "@supabase/supabase-js"
import { createPolar } from "@polar-sh/sdk/2026-10"
import { createClient } from "@/lib/supabase/server"
import { createSnapTransaction, isConfigured, PLAN_PRICE, PLAN_LABEL, type PlanId } from "@/lib/midtrans"
import { PLAN_PRICE_USD, prorataCharge, discountPrice, fmtDate, type SubPlanId } from "@/lib/plans"
import { POLAR_ENVIRONMENT, POLAR_PRODUCT_ID, polarConfigured } from "@/lib/polar"

/* Checkout scaffolding.
   The order row is written first (server-side, with the service role), then the
   payment session is created. The browser only ever receives the redirect URL;
   the plan itself is granted by the webhook, never by the client.

   Two rules are enforced here (T12), server-side so a forged client cannot
   bypass them: a plan that is already running cannot be bought again inside its
   month, and an upgrade pays only the prorated difference for the time left.
   Both the prorated amount and the per-account discount are computed from the
   authenticated user's own profile row, never from the request. */

export type CheckoutResult =
  | { ok: true; redirectUrl: string }
  | {
      ok: false
      error: "not_configured" | "not_logged_in" | "bad_plan" | "failed" | "already_subscribed" | "not_upgrade"
      message?: string
    }

export type PolarCheckoutResult = CheckoutResult

type SubState = {
  activePlan: SubPlanId | null
  endsAt: string | null
  discount: number
  name: string | null
  email: string | null
}

const PLAN_NAME: Record<SubPlanId, string> = { plus: "Plus", pro: "Pro" }

function orderId(userId: string, plan: PlanId): string {
  const stamp = Date.now().toString(36).toUpperCase()
  const tail = userId.replace(/-/g, "").slice(0, 6).toUpperCase()
  return `SLOE-${plan.toUpperCase()}-${stamp}-${tail}`
}

/* Reads the running subscription, the per-account discount and the name/email in
   one go, from the same row the debit RPC locks. */
async function readSubState(supabase: SupabaseClient, userId: string, fallbackEmail: string | null): Promise<SubState> {
  const { data } = await supabase
    .from("profiles")
    .select("full_name, email, plan, credits_reset_at, discount_percent")
    .eq("id", userId)
    .single()
  const p = (data ?? {}) as Record<string, unknown>
  const plan = (p.plan as string | null) ?? "free"
  const endsAt = (p.credits_reset_at as string | null) ?? null
  const running = plan !== "free" && !!endsAt && new Date(endsAt).getTime() > Date.now()
  return {
    activePlan: running ? (plan as SubPlanId) : null,
    endsAt,
    discount: Math.min(100, Math.max(0, Math.round(Number(p.discount_percent ?? 0) || 0))),
    name: (p.full_name as string | null) ?? null,
    email: (p.email as string | null) ?? fallbackEmail,
  }
}

/* The two refusal rules. `allowUpgrade` is false on the USD rail, where a
   prorated switch is not possible (fixed Polar price ids charge in full). */
function blockReason(
  plan: PlanId,
  sub: SubState,
  allowUpgrade: boolean,
): { error: "already_subscribed" | "not_upgrade"; message: string } | null {
  if (plan === "topup") return null
  const until = sub.endsAt ? fmtDate(sub.endsAt) : "the end of this month"
  if (sub.activePlan === plan) {
    return {
      error: "already_subscribed",
      message: `Your ${PLAN_NAME[sub.activePlan]} plan is already active until ${until}. It runs one month at a time — buy again when it ends.`,
    }
  }
  if (sub.activePlan === "pro") {
    return { error: "not_upgrade", message: `Pro is already the highest plan, active until ${until}. It stays until the period ends.` }
  }
  if (sub.activePlan && !allowUpgrade) {
    return {
      error: "not_upgrade",
      message: `You are on ${PLAN_NAME[sub.activePlan]} until ${until}. Switch to Pro when that month ends.`,
    }
  }
  return null
}

/* Midtrans needs a positive charge; a prorated switch on the last day can round
   to zero, so a small floor keeps the checkout valid. */
const MIN_CHARGE = 1000

export async function createCheckout(plan: PlanId): Promise<CheckoutResult> {
  if (!isConfigured()) return { ok: false, error: "not_configured" }
  if (plan !== "plus" && plan !== "pro" && plan !== "topup") return { ok: false, error: "bad_plan" }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "not_logged_in" }

  const sub = await readSubState(supabase, user.id, user.email ?? null)
  const blocked = blockReason(plan, sub, true)
  if (blocked) return { ok: false, ...blocked }

  // An upgrade pays only the prorated difference for the rest of the month; a
  // fresh month or a top-up pays the list price. The discount is applied last.
  const isUpgrade = plan !== "topup" && !!sub.activePlan && sub.activePlan !== plan
  const base = isUpgrade ? prorataCharge(sub.activePlan as SubPlanId, plan, sub.endsAt!) : PLAN_PRICE[plan]
  let amount = discountPrice(base, sub.discount)
  if (base > 0 && amount < MIN_CHARGE) amount = MIN_CHARGE

  // `passes` has no insert policy: an authenticated client cannot create a row,
  // so a forged "paid" pass is impossible. Writes go through the service role.
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) return { ok: false, error: "not_configured" }
  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const id = orderId(user.id, plan)
  // Insert first so a webhook that arrives before the user returns still finds
  // a row to update. Status starts as pending; only the webhook moves it.
  const { error: insertError } = await admin.from("passes").insert({
    user_id: user.id,
    plan,
    amount,
    order_id: id,
    status: "pending",
  })
  if (insertError) {
    return { ok: false, error: "failed", message: insertError.message }
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000"

  try {
    const snap = await createSnapTransaction({
      orderId: id,
      plan,
      amount,
      customer: { name: sub.name, email: sub.email },
      appUrl: origin,
      itemName: isUpgrade
        ? `${PLAN_LABEL[plan]} upgrade (prorated)`
        : plan === "topup"
          ? PLAN_LABEL.topup
          : `${PLAN_LABEL[plan]} — 1 month`,
    })
    return { ok: true, redirectUrl: snap.redirect_url }
  } catch (err) {
    // Leave the row as pending; the expiry job / webhook closes it later.
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : "unknown" }
  }
}

/* USD checkout through Polar. Same order-first rule as Midtrans above: the row
   is written before the Polar session exists, so the webhook always has
   something to match. The amount stored is in US cents, and payment_type says
   which provider the row belongs to. Polar charges a fixed product price, so a
   mid-month upgrade is not offered here — it waits for the period to end. */
export async function createPolarCheckout(plan: PlanId): Promise<PolarCheckoutResult> {
  if (!polarConfigured()) return { ok: false, error: "not_configured" }
  if (plan !== "plus" && plan !== "pro" && plan !== "topup") return { ok: false, error: "bad_plan" }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "not_logged_in" }

  const sub = await readSubState(supabase, user.id, user.email ?? null)
  const blocked = blockReason(plan, sub, false)
  if (blocked) return { ok: false, ...blocked }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const accessToken = process.env.POLAR_ACCESS_TOKEN
  if (!serviceKey || !accessToken) return { ok: false, error: "not_configured" }

  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const amount = PLAN_PRICE_USD[plan]
  const stamp = Date.now().toString(36).toUpperCase()
  const tail = user.id.replace(/-/g, "").slice(0, 6).toUpperCase()
  const id = `SLOE-POLAR-${plan.toUpperCase()}-${stamp}-${tail}`

  const { error: insertError } = await admin.from("passes").insert({
    user_id: user.id,
    plan,
    amount,
    order_id: id,
    status: "pending",
    payment_type: "polar",
  })
  if (insertError) return { ok: false, error: "failed", message: insertError.message }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

  try {
    const polar = createPolar({ accessToken, environment: POLAR_ENVIRONMENT })
    const checkout = await polar.checkouts.create({
      products: [POLAR_PRODUCT_ID[plan]],
      success_url: `${origin}/pricing?paid=1`,
      // Copied onto the resulting order, which is how the webhook finds the row.
      metadata: { order_id: id, user_id: user.id },
      external_customer_id: user.id,
      customer_email: sub.email ?? undefined,
    })
    return { ok: true, redirectUrl: checkout.url }
  } catch (err) {
    // Leave the row as pending; the pass expires with the checkout session.
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : "unknown" }
  }
}
