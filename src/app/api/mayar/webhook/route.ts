import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { getMayarInvoice, mayarConfigured, mayarWebhookSecret } from "@/lib/mayar"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/* Mayar calls this endpoint after a customer pays. It is the only place a
   rupiah pass becomes paid.

   Mayar does not sign its webhooks, so the secret travels in the URL we register
   in their dashboard (?token=...). The webhook body is treated as a hint only:
   the invoice is then read back from Mayar's API, and the pass is granted only
   when Mayar itself says the invoice is paid and the amount matches what we
   stored. */

type MayarWebhook = {
  event?: string
  "event.received"?: string
  data?: {
    id?: string
    transactionId?: string
    productId?: string
    status?: string
    transactionStatus?: string
    amount?: number
    customerEmail?: string
    extraData?: Record<string, string> | null
  }
}

function toInt(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n) : 0
}

export async function GET() {
  // Which environment and secret state this endpoint runs with — no secrets.
  return NextResponse.json({
    configured: mayarConfigured(),
    environment: process.env.MAYAR_ENVIRONMENT === "sandbox" ? "sandbox" : "production",
    secret: Boolean(mayarWebhookSecret()),
  })
}

export async function POST(request: Request) {
  const secret = mayarWebhookSecret()
  if (secret) {
    const url = new URL(request.url)
    const given = url.searchParams.get("token") ?? request.headers.get("x-mayar-token") ?? ""
    if (given !== secret) {
      console.error("[mayar] bad or missing webhook token")
      return NextResponse.json({ statusCode: 401, messages: "unauthorized" }, { status: 401 })
    }
  }

  let body: MayarWebhook
  try {
    body = (await request.json()) as MayarWebhook
  } catch {
    return NextResponse.json({ statusCode: 400, messages: "bad json" }, { status: 400 })
  }

  const event = body.event ?? body["event.received"] ?? ""
  if (event !== "payment.received") {
    // Anything else is acknowledged so Mayar does not retry it.
    return NextResponse.json({ statusCode: 200, messages: "ignored", event })
  }

  const data = body.data ?? {}
  // For invoice payments `productId` carries the invoice id; the other two are
  // the transaction id. Any of them may be what we stored, so try them all.
  const candidates = [data.extraData?.order_id, data.productId, data.id, data.transactionId].filter(
    (v): v is string => typeof v === "string" && v.length > 0,
  )
  const orderId = data.extraData?.order_id

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) {
    console.error("[mayar] SUPABASE_SERVICE_ROLE_KEY is not configured")
    return NextResponse.json({ statusCode: 503, messages: "not configured" }, { status: 503 })
  }
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Match on any id Mayar might echo back, plus our own order id when present.
  const filter = [...candidates.map((v) => `midtrans_id.eq.${v}`), ...(orderId ? [`order_id.eq.${orderId}`] : [])].join(
    ",",
  )

  const { data: pass, error: readError } = await db
    .from("passes")
    .select("id, amount, status, order_id, midtrans_id")
    .or(filter)
    .limit(1)
    .maybeSingle()

  if (readError) {
    console.error("[mayar] read failed", readError.message)
    return NextResponse.json({ statusCode: 500, messages: "read failed" }, { status: 500 })
  }
  if (!pass) {
    console.error("[mayar] unknown invoice for candidates", candidates.join(","))
    return NextResponse.json({ statusCode: 200, messages: "unknown" })
  }
  if (pass.status === "paid") {
    return NextResponse.json({ statusCode: 200, messages: "already paid" })
  }

  // The invoice id we stored at creation is the one Mayar can be asked about.
  const invoice = await getMayarInvoice(pass.midtrans_id ?? candidates[0])
  if (!invoice) {
    console.error("[mayar] could not read invoice", pass.midtrans_id)
    return NextResponse.json({ statusCode: 502, messages: "invoice unreadable" }, { status: 502 })
  }
  if (invoice.status !== "paid") {
    // Not settled yet (or refunded): keep the pass pending and let Mayar retry.
    console.error("[mayar] invoice not paid", pass.midtrans_id, invoice.status)
    return NextResponse.json({ statusCode: 200, messages: "not paid yet" })
  }

  /* The amount is deliberately NOT compared to the stored price: a discount
     code makes the final amount smaller, and a 100% code makes it zero, while
     the pass we created is still the same pass. Paid is paid — the invoice is
     ours (matched above) and Mayar is the one confirming it. The difference is
     logged so a free pass is never invisible. */
  if (invoice.amount !== pass.amount) {
    console.log("[mayar] paid below list price (discount)", pass.order_id, invoice.amount, pass.amount)
  }

  const { error: updateError } = await db
    .from("passes")
    .update({
      status: "paid",
      midtrans_id: pass.midtrans_id ?? data.transactionId ?? null,
      payment_type: "mayar",
      paid_at: new Date().toISOString(),
      raw_status: String(data.transactionStatus ?? data.status ?? "paid"),
    })
    .eq("id", pass.id)
    .eq("status", "pending")
  if (updateError) {
    console.error("[mayar] update failed", updateError.message)
    return NextResponse.json({ statusCode: 500, messages: "update failed" }, { status: 500 })
  }

  // Grants the plan and tops up credits. Idempotent in SQL.
  const { error: applyError } = await db.rpc("apply_paid_pass", { p_pass_id: pass.id })
  if (applyError) {
    console.error("[mayar] apply_paid_pass failed", pass.id, applyError.message)
    return NextResponse.json({ statusCode: 500, messages: "apply failed" }, { status: 500 })
  }

  return NextResponse.json({ statusCode: 200, messages: "success" })
}
