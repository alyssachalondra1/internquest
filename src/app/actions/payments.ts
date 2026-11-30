"use server"

import { createClient as createAdmin } from "@supabase/supabase-js"
import { createPolar } from "@polar-sh/sdk/2026-10"
import { createClient } from "@/lib/supabase/server"
import { createMayarInvoice, mayarConfigured, type MayarInvoiceItem } from "@/lib/mayar"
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
   payment back to this row. `shortcut: we do not collect a phone number yet, so
   the invoice carries a placeholder — upgrade when the profile has one. */
const PLACEHOLDER_MOBILE = "08000000000"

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
      name: profile?.full_name || "Sloe user",
      email: profile?.email || user.email || "",
      mobile: PLACEHOLDER_MOBILE,
      description: plan === "topup" ? "Sloe top-up — 30 gems" : `Sloe ${PLAN_LABEL[plan]} — 1 month`,
      items,
      // Comes back on the webhook, and is read again from Mayar's own API.
      extraData: { order_id: id, user_id: user.id },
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
