/* Mayar — the Indonesian rails (QRIS, virtual account, e-wallet, outlet).
   Replaces Midtrans. Everything here is server-only: the API key is never sent
   to the browser, and a pass only becomes paid in the webhook.

   API v2 (v1 is deprecated as of 1 Oct 2026):
     production  https://api.mayar.id/hl/v2
     sandbox     https://api.mayar.io/hl/v2
   Docs: docs/payments/mayar-setup.md */

const API_KEY = process.env.MAYAR_API_KEY ?? ""
const SANDBOX = process.env.MAYAR_ENVIRONMENT === "sandbox"
const BASE = SANDBOX ? "https://api.mayar.io/hl/v2" : "https://api.mayar.id/hl/v2"

export const MAYAR_ENVIRONMENT = SANDBOX ? "sandbox" : "production"

export function mayarConfigured(): boolean {
  return API_KEY.length > 0
}

/* Mayar does not sign its webhooks. The only way to know a delivery really
   comes from Mayar is a secret that lives in the URL we hand them, so the
   endpoint checks it before doing anything else. */
export function mayarWebhookSecret(): string {
  return process.env.MAYAR_WEBHOOK_SECRET ?? ""
}

export type MayarInvoiceItem = { quantity: number; rate: number; description: string }

export type MayarInvoice = { id: string; link: string; transactionId: string; expiresAt: number }

/** Creates an invoice and returns the hosted payment link. */
export async function createMayarInvoice(args: {
  name: string
  email: string
  mobile: string
  description: string
  items: MayarInvoiceItem[]
  extraData: Record<string, string>
  expiresAt: Date
  redirectUrl: string
}): Promise<MayarInvoice> {
  const res = await fetch(`${BASE}/invoices/create`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      name: args.name,
      email: args.email,
      mobile: args.mobile,
      description: args.description,
      redirectUrl: args.redirectUrl,
      expiredAt: args.expiresAt.toISOString(),
      items: args.items,
      extraData: args.extraData,
    }),
    cache: "no-store",
  })

  const json = (await res.json().catch(() => null)) as
    | {
        data?: { id?: string; link?: string; transactionId?: string; expiredAt?: number }
        | { field?: string; message?: string }[]
        messages?: string
        detail?: unknown
      }
    | null

  const data = json?.data
  const invoice = Array.isArray(data) ? undefined : data

  if (!res.ok || !invoice?.id || !invoice.link) {
    /* Mayar itemises a rejected request in `data` as [{ field, message }]; put
       every field it complained about into the message so the button can show
       the real reason instead of a bare "Validation Error". */
    const fields = Array.isArray(json?.data)
      ? json.data.map((e) => `${e.field ?? "?"}: ${e.message ?? ""}`).join("; ")
      : typeof json?.detail === "string"
        ? json.detail
        : ""
    throw new Error(`MAYAR_${res.status}: ${json?.messages ?? "no payment link"}${fields ? " — " + fields : ""}`)
  }
  return {
    id: invoice.id,
    link: invoice.link,
    transactionId: invoice.transactionId ?? "",
    expiresAt: invoice.expiredAt ?? 0,
  }
}

/**
 * Reads an invoice straight from Mayar. The webhook body cannot be the source
 * of truth: Mayar's own documented example sends `amount: 0`, so the amount and
 * the paid status are both confirmed against this call before anything is
 * granted. Returns null when the invoice cannot be read.
 */
export async function getMayarInvoice(id: string): Promise<{ status: string; amount: number } | null> {
  const res = await fetch(`${BASE}/invoices/${id}`, {
    headers: { Authorization: `Bearer ${API_KEY}`, Accept: "application/json" },
    cache: "no-store",
  })
  if (!res.ok) return null
  const json = (await res.json().catch(() => null)) as { data?: { status?: string; amount?: number } } | null
  if (!json?.data) return null
  return { status: String(json.data.status ?? ""), amount: Number(json.data.amount ?? 0) }
}
