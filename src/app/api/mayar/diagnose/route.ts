import { NextResponse } from "next/server"
import { createMayarInvoice, mayarConfigured, mayarWebhookSecret } from "@/lib/mayar"
import { PLAN_LABEL, PLAN_PRICE, type PlanId } from "@/lib/plans"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/* Temporary diagnostic for the rupiah checkout. It builds the same invoice
   payload the checkout builds, sends it to Mayar, and returns the payload next
   to Mayar's full answer — including the field-by-field rejection when Mayar
   refuses it, which the button only shows as a bare "Validation Error".

   Gated by the webhook secret so it cannot be used to spam invoices, and
   removed once the checkout is confirmed working. */
export async function GET(request: Request) {
  const secret = mayarWebhookSecret()
  const url = new URL(request.url)
  if (!secret || url.searchParams.get("token") !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  if (!mayarConfigured()) {
    return NextResponse.json({ error: "mayar not configured" }, { status: 503 })
  }

  const plan = (url.searchParams.get("plan") ?? "pro") as PlanId
  if (plan !== "plus" && plan !== "pro" && plan !== "topup") {
    return NextResponse.json({ error: "bad plan" }, { status: 400 })
  }

  const name = url.searchParams.get("name") ?? "Sloe user"
  const email = url.searchParams.get("email") ?? "sloe.diagnose@gmail.com"
  const amount = PLAN_PRICE[plan]

  const payload = {
    name,
    email,
    mobile: "081234567890",
    description: plan === "topup" ? "Sloe top-up — 30 gems" : `Sloe ${PLAN_LABEL[plan]} — 1 month`,
    redirectUrl: "https://sloe.my.id/pricing?paid=1",
    expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    items: [
      {
        quantity: 1,
        rate: amount,
        description: plan === "topup" ? `${PLAN_LABEL.topup} (10 AI actions)` : `${PLAN_LABEL[plan]} — 1 month`,
      },
    ],
    extraData: { order_id: `SLOE-DIAGNOSE-${plan.toUpperCase()}`, user_id: "diagnostic" },
  }

  try {
    const invoice = await createMayarInvoice({
      name,
      email,
      mobile: payload.mobile,
      description: payload.description,
      items: payload.items,
      extraData: payload.extraData,
      redirectUrl: payload.redirectUrl,
      expiresAt: new Date(payload.expiredAt),
    })
    return NextResponse.json({ ok: true, plan, payload, invoice })
  } catch (err) {
    return NextResponse.json({
      ok: false,
      plan,
      payload,
      error: err instanceof Error ? err.message : "unknown",
    })
  }
}
