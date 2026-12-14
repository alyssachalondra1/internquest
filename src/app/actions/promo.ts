"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"

export type PromoResult = { ok: true; plan: string; until: string } | { ok: false; message: string }

const MESSAGES: Record<string, string> = {
  not_logged_in: "Log in first, then enter the code again.",
  invalid: "That code is unknown or no longer valid.",
  used_up: "This code has been fully used.",
  already_redeemed: "Your account has already used a promo code. Each account can use one code.",
  already_paid: "Your paid plan is still active. Use the code after it ends.",
  no_profile: "Your profile is not ready yet. Reload the page and try again.",
}

/* Redeems a promo code for the signed-in account. The code is trimmed and
   upper-cased here; all checks (validity, quota, one code per account, no
   override of a running paid plan) live in the redeem_promo_code RPC, which
   reads the user from auth.uid(). */
export async function redeemPromoCode(rawCode: string): Promise<PromoResult> {
  const code = String(rawCode ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 32)
  if (code.length < 3) return { ok: false, message: "Enter the full promo code." }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: MESSAGES.not_logged_in }

  const { data, error } = await supabase.rpc("redeem_promo_code", { p_code: code })
  if (error) return { ok: false, message: "The promo code cannot be used right now. Try again in a moment." }

  const res = (data ?? {}) as { ok?: boolean; error?: string; plan?: string; until?: string }
  if (!res.ok) return { ok: false, message: MESSAGES[res.error ?? ""] ?? MESSAGES.invalid }

  revalidatePath("/pricing")
  revalidatePath("/profile")
  revalidatePath("/dashboard")
  return { ok: true, plan: res.plan ?? "plus", until: res.until ?? "" }
}
