import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { fetchTransactionStatus, isSettled } from "@/lib/midtrans"

/* The `passes` table has no insert/update policy on purpose: only the service
   role writes it. Both the Midtrans webhook and the buyer's return trip run
   through this one routine, so a plan is granted in exactly one place. */

/** Service-role client. Null when the key is missing, so callers refuse cleanly. */
export function adminClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return null
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

/**
 * Marks a still-pending pass paid and runs the idempotent grant. The update is
 * guarded on `status = pending`, so a second call (webhook retry, page revisit)
 * flips nothing and returns false — a pass is never granted twice.
 */
export async function settlePass(
  admin: SupabaseClient,
  passId: string,
  info: { midtransId?: string | null; paymentType?: string | null; rawStatus?: string | null },
): Promise<boolean> {
  const { data, error } = await admin
    .from("passes")
    .update({
      status: "paid",
      midtrans_id: info.midtransId ?? null,
      payment_type: info.paymentType ?? null,
      paid_at: new Date().toISOString(),
      raw_status: info.rawStatus ?? null,
    })
    .eq("id", passId)
    .eq("status", "pending")
    .select("id")
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) return false

  const { error: applyError } = await admin.rpc("apply_paid_pass", { p_pass_id: passId })
  if (applyError) throw new Error(applyError.message)
  return true
}

/**
 * The buyer's return trip: checkout sends the browser to /pricing?paid=1. For
 * every still-pending Midtrans order of this user, read the truth from Midtrans
 * and grant when it says paid — so a plan activates without waiting for the
 * notification. Idempotent: revisiting the page costs one read per pending row
 * and grants nothing twice.
 */
export async function syncPendingMidtransPasses(userId: string): Promise<void> {
  const admin = adminClient()
  if (!admin) return

  const { data: pending } = await admin
    .from("passes")
    .select("id, order_id")
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(5)

  for (const pass of pending ?? []) {
    const tx = await fetchTransactionStatus(pass.order_id)
    if (!tx || !isSettled(tx.transaction_status, tx.fraud_status ?? "")) continue
    try {
      await settlePass(admin, pass.id, {
        midtransId: tx.transaction_id ?? null,
        paymentType: tx.payment_type ?? null,
        rawStatus: tx.transaction_status,
      })
    } catch (err) {
      // Never break the pricing page over one order; the webhook is the retry path.
      console.error("[midtrans] return-trip settle failed", pass.id, err instanceof Error ? err.message : err)
    }
  }
}
