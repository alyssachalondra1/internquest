import crypto from "node:crypto"
import { PLAN_LABEL, PLAN_PRICE, type PlanId } from "@/lib/plans"

/* Midtrans scaffolding.
   Snap is used so the payment page (QRIS, e-wallet, bank transfer) is hosted by
   Midtrans and we never touch card data. Nothing here runs without keys: when
   MIDTRANS_SERVER_KEY is missing, isConfigured() is false and the checkout
   action refuses instead of pretending. */

// Prices and labels live in @/lib/plans (shared with the upsell UI). Re-exported
// so existing callers keep importing them from here.
export { PLAN_LABEL, PLAN_PRICE }
export type { PlanId }

const RAW_KEY = process.env.MIDTRANS_SERVER_KEY ?? ""
/* A pasted key often carries a trailing newline or space; it hashes differently
   and reads exactly like a wrong key, so trim before signing or verifying. */
const SERVER_KEY = RAW_KEY.trim()
/* Midtrans signs every notification with the server key of the environment it
   came from, so only the one configured key can sign one. */
const SIGN_KEYS = [SERVER_KEY].filter((k) => k.length > 0)
/* The key announces its own environment: production keys start with "Mid-",
   sandbox keys with "SB-Mid-". Pasting the production key is therefore all it
   takes to go live — there is no second flag to forget. */
const IS_PRODUCTION = SERVER_KEY.startsWith("Mid-")
const SNAP_BASE = IS_PRODUCTION
  ? "https://app.midtrans.com/snap/v1/transactions"
  : "https://app.sandbox.midtrans.com/snap/v1/transactions"

export function isConfigured(): boolean {
  return SERVER_KEY.length > 0
}

/* Payment channels offered on the Snap page. One list feeds both the Snap
   request and every sentence that tells a buyer how they can pay, so the copy
   can never promise a channel the checkout does not show.
   Override with MIDTRANS_ENABLED_PAYMENTS (comma separated Midtrans codes) once
   a new channel is activated in the Midtrans dashboard, for example:
     MIDTRANS_ENABLED_PAYMENTS=other_qris,gopay,shopeepay,echannel,bni_va,bri_va,permata_va,cimb_va */
const CHANNEL_LABEL: Record<string, string> = {
  other_qris: "QRIS",
  gopay: "GoPay",
  shopeepay: "ShopeePay",
  echannel: "Mandiri",
  bni_va: "BNI",
  bri_va: "BRI",
  permata_va: "Permata",
  cimb_va: "CIMB Niaga",
  bca_va: "BCA",
  bsi_va: "BSI",
}
const DEFAULT_CHANNELS = ["gopay", "echannel", "bni_va", "bri_va", "permata_va", "cimb_va"]

export const ENABLED_PAYMENTS: string[] = (() => {
  const raw = (process.env.MIDTRANS_ENABLED_PAYMENTS ?? "").trim()
  if (!raw) return DEFAULT_CHANNELS
  const list = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s in CHANNEL_LABEL)
  return list.length ? Array.from(new Set(list)) : DEFAULT_CHANNELS
})()

/** One chip label per enabled channel, e.g. ["GoPay", "Mandiri VA", ...]. */
export function paymentChannelLabels(): string[] {
  return ENABLED_PAYMENTS.map((c) =>
    c.endsWith("_va") || c === "echannel" ? CHANNEL_LABEL[c] + " VA" : CHANNEL_LABEL[c],
  )
}

/** "QRIS, GoPay atau transfer bank (Mandiri, BNI, ...)" in the buyer's words. */
export function paymentChannelsText(): string {
  const direct = ENABLED_PAYMENTS.filter((c) => !c.endsWith("_va") && c !== "echannel").map((c) => CHANNEL_LABEL[c])
  const banks = ENABLED_PAYMENTS.filter((c) => c.endsWith("_va") || c === "echannel").map((c) => CHANNEL_LABEL[c])
  const parts = [...direct]
  if (banks.length) parts.push(`virtual account bank (${banks.join(", ")})`)
  if (parts.length <= 1) return parts.join("")
  return parts.slice(0, -1).join(", ") + " atau " + parts[parts.length - 1]
}

/** English version for the English public pages: "GoPay or a bank virtual account (Mandiri, ...)". */
export function paymentChannelsTextEn(): string {
  const direct = ENABLED_PAYMENTS.filter((c) => !c.endsWith("_va") && c !== "echannel").map((c) => CHANNEL_LABEL[c])
  const banks = ENABLED_PAYMENTS.filter((c) => c.endsWith("_va") || c === "echannel").map((c) => CHANNEL_LABEL[c])
  const parts = [...direct]
  if (banks.length) parts.push(`a bank virtual account (${banks.join(", ")})`)
  if (parts.length <= 1) return parts.join("")
  return parts.slice(0, -1).join(", ") + " or " + parts[parts.length - 1]
}

export type SnapResult = {
  token: string
  redirect_url: string
}

/**
 * Creates a Snap transaction. The order id is ours and is stored in `passes`
 * before this is called, so a webhook can always be matched back to a row.
 */
export async function createSnapTransaction(args: {
  orderId: string
  plan: PlanId
  amount: number
  customer: { name?: string | null; email?: string | null }
  appUrl: string
  /** Item name shown on the Midtrans page; defaults to "<plan> — 1 month". */
  itemName?: string
}): Promise<SnapResult> {
  if (!isConfigured()) throw new Error("MIDTRANS_NOT_CONFIGURED")

  const defaultName = args.plan === "topup" ? PLAN_LABEL.topup : `${PLAN_LABEL[args.plan]} — 1 month`
  const body = {
    transaction_details: { order_id: args.orderId, gross_amount: args.amount },
    item_details: [
      {
        id: args.plan,
        price: args.amount,
        quantity: 1,
        name: args.itemName || defaultName,
      },
    ],
    // Channels come from ENABLED_PAYMENTS above (env-configurable).
    enabled_payments: ENABLED_PAYMENTS,
    customer_details: {
      first_name: args.customer.name || "Sloe user",
      email: args.customer.email || undefined,
    },
    callbacks: { finish: `${args.appUrl}/pricing?paid=1` },
    expiry: { unit: "hours", duration: 24 },
  }

  const res = await fetch(SNAP_BASE, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: "Basic " + Buffer.from(`${SERVER_KEY}:`).toString("base64"),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  })

  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(`MIDTRANS_HTTP_${res.status}${text ? ": " + text.slice(0, 200) : ""}`)
  }

  const json = (await res.json()) as SnapResult
  if (!json?.token) throw new Error("MIDTRANS_NO_TOKEN")
  return json
}

/**
 * Midtrans signs webhook notifications as
 * sha512(order_id + status_code + gross_amount + server_key).
 * Anything that does not match is dropped before it can touch the database.
 */
export function verifySignature(input: {
  order_id: string
  status_code: string
  gross_amount: string
  signature_key: string
}): boolean {
  if (SIGN_KEYS.length === 0) return false
  const given = (input.signature_key || "").toLowerCase()
  const payload = `${input.order_id}${input.status_code}${input.gross_amount}`
  return SIGN_KEYS.some((key) => {
    const expected = crypto.createHash("sha512").update(payload + key).digest("hex")
    if (given.length !== expected.length) return false
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given))
  })
}

/** How many server keys can currently sign a notification. Used for diagnostics. */
export function signatureKeyCount(): number {
  return SIGN_KEYS.length
}

/**
 * Non-secret facts about the configured keys, so an operator can tell which
 * environment the webhook is listening to without reading the secret.
 * A Midtrans key announces its environment in its first four characters
 * ("SB-M..." for sandbox, "Mid-..." for production).
 */
export function keyFingerprint(): { count: number; prefixes: string[]; lengths: number[]; production: boolean; whitespace: boolean } {
  return {
    count: SIGN_KEYS.length,
    prefixes: SIGN_KEYS.map((key) => key.slice(0, 4)),
    lengths: SIGN_KEYS.map((key) => key.length),
    production: SIGN_KEYS.some((key) => key.startsWith("Mid-")),
    // True when the raw env value carries whitespace the trim above removed.
    whitespace: /\s/.test(RAW_KEY),
  }
}

/** Midtrans statuses that mean the money arrived. */
export function isPaidStatus(status: string): boolean {
  return status === "capture" || status === "settlement"
}

/** Statuses that close a pending pass without payment. */
export function isDeadStatus(status: string): boolean {
  return status === "expire" || status === "cancel" || status === "deny" || status === "failure"
}

/** A status means the money arrived and is not held for review. */
export function isSettled(status: string, fraud: string): boolean {
  return isPaidStatus(status) && (fraud === "" || fraud === "accept")
}

export type MidtransStatus = {
  transaction_status: string
  fraud_status?: string
  transaction_id?: string
  payment_type?: string
  gross_amount?: string
}

/**
 * Reads a transaction back from Midtrans by our order id. This is the
 * provider-side truth the buyer's return trip relies on when the notification
 * has not landed yet. Returns null when Midtrans does not know the order, the
 * key is not configured, or the call fails — callers then simply wait.
 */
export async function fetchTransactionStatus(orderId: string): Promise<MidtransStatus | null> {
  if (!isConfigured()) return null
  const base = IS_PRODUCTION ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2"
  try {
    const res = await fetch(`${base}/${encodeURIComponent(orderId)}/status`, {
      headers: {
        Accept: "application/json",
        Authorization: "Basic " + Buffer.from(`${SERVER_KEY}:`).toString("base64"),
      },
      cache: "no-store",
      // A page render waits on this; never let a slow Midtrans hang the request.
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return null
    const json = (await res.json()) as MidtransStatus
    return json?.transaction_status ? json : null
  } catch {
    return null
  }
}
