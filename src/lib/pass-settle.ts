import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { fetchTransactionStatus, isSettled } from "@/lib/midtrans"

/* The `passes` table has no insert/update policy on purpose: only the service
   role writes it. The Midtrans webhook and the buyer's page-load sync both run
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
 * Marks a still-pending pass paid and grants its entitlement. Two steps, but
 * both are safe to repeat:
 *   - the status flip is guarded on `status = 'pending'`, so a second call
 *     changes nothing;
 *   - the grant is re-run when this call flipped the row, or when the row was
 *     paid but never applied — so a grant that failed right after the flip is
 *     completed on the next call instead of being lost, and a top-up is never
 *     granted twice.
 * Returns true when the entitlement is in place (now or already).
 *
 * Safety: the grant is re-run ONLY when the row just flipped to paid, or when a
 * paid row was never applied (`applied_at` null, from migration 0011). On a row
 * that is already granted we stop — so a duplicated webhook can never double-fire
 * a top-up, even before 0011 is applied (when the column is absent we stop too).
 */
export async function settlePass(
  admin: SupabaseClient,
  passId: string,
  info: { midtransId?: string | null; paymentType?: string | null; rawStatus?: string | null },
): Promise<boolean> {
  // Only set fields we actually have, so a re-apply never blanks a stored value.
  const patch: Record<string, unknown> = { status: "paid", paid_at: new Date().toISOString() }
  if (info.midtransId) patch.midtrans_id = info.midtransId
  if (info.paymentType) patch.payment_type = info.paymentType
  if (info.rawStatus) patch.raw_status = info.rawStatus

  const { data: flipped, error: flipError } = await admin
    .from("passes")
    .update(patch)
    .eq("id", passId)
    .eq("status", "pending")
    .select("id")
  if (flipError) throw new Error(flipError.message)
  const flipsNow = (flipped?.length ?? 0) > 0

  if (!flipsNow) {
    // Already paid. Re-run the grant only if it was never applied. Before 0011
    // the column is absent, so we stop rather than risk a double grant.
    const { data: row, error: readError } = await admin
      .from("passes")
      .select("applied_at")
      .eq("id", passId)
      .single()
    if (readError || !row || row.applied_at != null) return false
  }

  const { data, error } = await admin.rpc("apply_paid_pass", { p_pass_id: passId })
  if (error) throw new Error(error.message)
  return data === true
}

/**
 * Brings a user's passes up to date against Midtrans. Runs on every visit to
 * Pricing, Profile and Dashboard, not just the `?paid=1` return trip, so a buyer
 * who closes the GoPay/QRIS screen (and never comes back to the callback URL)
 * still activates their plan the next time they open the app.
 *
 * Part 1: pending orders — ask Midtrans for the truth; if settled, settle.
 * Part 2: paid but never granted (a flip that outran a failed grant) — re-apply.
 * Both are idempotent, so running this on every page load grants nothing twice.
 */
export async function syncUserPasses(userId: string): Promise<number> {
  const admin = adminClient()
  if (!admin) return 0
  let granted = 0

  const { data: pending } = await admin
    .from("passes")
    .select("id, order_id, payment_type")
    .eq("user_id", userId)
    .eq("status", "pending")
    // Pesanan Midtrans kedaluwarsa dalam hitungan jam (GoPay 15 menit, VA 24 jam).
    // Pesanan lama yang ditinggal tidak perlu dicek ulang setiap halaman dibuka.
    .gte("created_at", new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString())
    .order("created_at", { ascending: false })
    .limit(3)

  for (const pass of pending ?? []) {
    // Polar rows are fulfilled by their own webhook; only Midtrans is polled here.
    if (pass.payment_type === "polar") continue
    const tx = await fetchTransactionStatus(pass.order_id)
    if (!tx || !isSettled(tx.transaction_status, tx.fraud_status ?? "")) continue
    try {
      if (
        await settlePass(admin, pass.id, {
          midtransId: tx.transaction_id ?? null,
          paymentType: tx.payment_type ?? null,
          rawStatus: tx.transaction_status,
        })
      ) {
        granted++
      }
    } catch (err) {
      // Never break the page over one order; the webhook is the other retry path.
      console.error("[midtrans] sync settle failed", pass.id, err instanceof Error ? err.message : err)
    }
  }

  const { data: ungranted } = await admin
    .from("passes")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "paid")
    .is("applied_at", null)
    .limit(10)

  for (const pass of ungranted ?? []) {
    try {
      if (await settlePass(admin, pass.id, {})) granted++
    } catch (err) {
      console.error("[midtrans] re-grant failed", pass.id, err instanceof Error ? err.message : err)
    }
  }

  return granted
}
