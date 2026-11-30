"use server"

import { createClient as createAdmin } from "@supabase/supabase-js"
import { createPolar } from "@polar-sh/sdk/2026-10"
import { createClient } from "@/lib/supabase/server"
import { createMayarInvoice, getMayarInvoice, mayarConfigured, type MayarInvoiceItem } from "@/lib/mayar"
import { PLAN_LABEL, PLAN_PRICE, PLAN_PRICE_USD, type PlanId } from "@/lib/plans"
import { POLAR_ENVIRONMENT, POLAR_PRODUCT_ID, polarConfigured } from "@/lib/polar"

/* Checkout scaffolding.
   The order row is written first (server-side, with the service role), then the
   Snap transaction is created. The browser only ever receives the redirect URL;
   the plan itself is granted by the webhook, never by the client. */

export type CheckoutResult =
  | { ok: true; redirectUrl: string }
  | { ok: false; error: "not_configured" | "not_logged_in" | "bad_plan" | "failed"; message?: string }

function orderId(userId: string, plan: PlanId): string {
  const stamp = Date.now().toString(36).toUpperCase()
  const tail = userId.replace(/-/g, "").slice(0, 6).toUpperCase()
  return `SLOE-${plan.toUpperCase()}-${stamp}-${tail}`
}

/* Rupiah checkout through Mayar. The pass row is written first so a webhook
   that arrives before the browser returns still finds something to update; the
   invoice id is stored straight after, which is how the webhook matches the
   payment back to this row. */
/* Mayar requires a phone number of at least 10 digits, and Sloe does not collect
   one yet, so a valid Indonesian placeholder is sent. `shortcut: replace with the
   real number once the profile stores one. */
const PLACEHOLDER_MOBILE = "081234567890"

/** Mayar rejects anything shorter than 10 digits, so keep the digits and fall
 *  back to the placeholder when there are not enough of them. */
function mayarMobile(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "")
  return digits.length >= 10 ? digits : PLACEHOLDER_MOBILE
}

export async function createMayarCheckout(plan: PlanId): Promise<CheckoutResult> {
  if (!mayarConfigured()) {
    return { ok: false, error: "not_configured" }
  }
  if (plan !== "plus" && plan !== "pro" && plan !== "topup") {
    return { ok: false, error: "bad_plan" }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "not_logged_in" }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", user.id)
    .single()

  const amount = PLAN_PRICE[plan]
  const id = orderId(user.id, plan)
  const origin =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

  // `passes` has no insert policy: an authenticated client cannot create a row,
  // so a forged "paid" pass is impossible. Writes go through the service role.
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) return { ok: false, error: "not_configured" }
  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { error: insertError } = await admin.from("passes").insert({
    user_id: user.id,
    plan,
    amount,
    order_id: id,
    status: "pending",
    payment_type: "mayar",
  })
  if (insertError) {
    return { ok: false, error: "failed", message: insertError.message }
  }

  const items: MayarInvoiceItem[] = [
    {
      quantity: 1,
      rate: amount,
      description: plan === "topup" ? `${PLAN_LABEL.topup} (10 AI actions)` : `${PLAN_LABEL[plan]} — 1 month`,
    },
  ]

  try {
    const invoice = await createMayarInvoice({
      name: profile?.full_name?.trim() || "Sloe user",
      email: profile?.email?.trim() || user.email || "",
      mobile: mayarMobile(null),
      description: plan === "topup" ? "Sloe top-up — 30 gems" : `Sloe ${PLAN_LABEL[plan]} — 1 month`,
      items,
      // Comes back on the webhook, and is read again from Mayar's own API.
      extraData: { order_id: id, user_id: user.id },
      // Where Mayar sends the buyer after paying: the pricing page, which then
      // re-checks the invoice and activates the plan on the spot.
      redirectUrl: `${origin}/pricing?paid=1`,
      // One day to pay, the same window the rupiah flow always had.
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    })

    // Store Mayar's invoice id: the webhook is matched against this, and the
    // invoice is re-read from Mayar to confirm the payment before granting.
    const { error: linkError } = await admin
      .from("passes")
      .update({ midtrans_id: invoice.id })
      .eq("order_id", id)
    if (linkError) {
      return { ok: false, error: "failed", message: linkError.message }
    }

    return { ok: true, redirectUrl: invoice.link }
  } catch (err) {
    // Leave the row as pending; an unpaid invoice simply expires.
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : "unknown" }
  }
}

/* Called when the buyer lands back on /pricing?paid=1. Mayar does not reliably
   deliver a webhook for a zero-value invoice (a 100% coupon pays Rp0), so the
   return trip is a second chance: every pending rupiah pass of this user is
   re-checked against Mayar, and any invoice Mayar reports as paid activates the
   plan right here. Idempotent — the UPDATE only touches rows still pending. */
export async function syncMayarPayments(): Promise<{ checked: number; activated: number }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user || !mayarConfigured()) return { checked: 0, activated: 0 }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) return { checked: 0, activated: 0 }
  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const since = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  const { data: rows } = await admin
    .from("passes")
    .select("id, midtrans_id, order_id")
    .eq("user_id", user.id)
    .eq("status", "pending")
    .eq("payment_type", "mayar")
    .not("midtrans_id", "is", null)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5)

  let activated = 0
  const checked = rows?.length ?? 0
  for (const row of rows ?? []) {
    const invoice = await getMayarInvoice(row.midtrans_id as string)
    if (!invoice || invoice.status !== "paid") continue

    const { error: updateError } = await admin
      .from("passes")
      .update({
        status: "paid",
        payment_type: "mayar",
        paid_at: new Date().toISOString(),
        raw_status: "paid (checked on return)",
      })
      .eq("id", row.id)
      .eq("status", "pending")
    if (updateError) continue

    const { error: applyError } = await admin.rpc("apply_paid_pass", { p_pass_id: row.id })
    if (applyError) {
      console.error("[mayar] apply_paid_pass failed on return", row.id, applyError.message)
      continue
    }
    activated++
  }

  return { checked, activated }
}

export type PolarCheckoutResult =
  | { ok: true; redirectUrl: string }
  | { ok: false; error: "not_configured" | "not_logged_in" | "bad_plan" | "failed"; message?: string }

/* USD checkout through Polar. Same order-first rule as Mayar above: the row
   is written before the Polar session exists, so the webhook always has
   something to match. The amount stored is in US cents, and payment_type says
   which provider the row belongs to. */
export async function createPolarCheckout(plan: PlanId): Promise<PolarCheckoutResult> {
  if (!polarConfigured()) return { ok: false, error: "not_configured" }
  if (plan !== "plus" && plan !== "pro" && plan !== "topup") return { ok: false, error: "bad_plan" }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "not_logged_in" }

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
      customer_email: user.email ?? undefined,
    })
    return { ok: true, redirectUrl: checkout.url }
  } catch (err) {
    // Leave the row as pending; the pass expires with the checkout session.
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : "unknown" }
  }
}
