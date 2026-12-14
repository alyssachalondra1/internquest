"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { isCreatorTier } from "@/lib/creator-rewards"
import { getT } from "@/lib/i18n/server"

export type CreatorClaimResult = { ok: true; amount: number } | { ok: false; message: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/* Owner asks for the Group Creator reward. Everything is checked again in the
   database (owner, group age, active members, tier order); the user comes from the
   session, never from the client. */
export async function submitCreatorClaim(groupId: string, tier: string): Promise<CreatorClaimResult> {
  const t = await getT()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: t("Log in first, then try again.") }
  if (!UUID.test(groupId) || !isCreatorTier(tier)) return { ok: false, message: t("That reward tier is not available.") }

  const { data, error } = await supabase.rpc("submit_creator_reward_claim", { p_group: groupId, p_tier: tier })
  if (error) return { ok: false, message: t("The claim cannot be sent right now. Try again in a moment.") }
  const res = data as { ok: boolean; error?: string; amount_idr?: number; active_members?: number }
  if (!res?.ok) {
    const msg: Record<string, string> = {
      not_owner: t("Only the group owner can claim this reward."),
      too_new: t("A group can claim once it is at least 7 days old."),
      bad_tier: t("That reward tier is not available."),
      pending_exists: t("This group already has a claim in review."),
      tier_not_higher: t("This group already received that tier. Claim again at the next one."),
      not_enough_members: t("This group has {n} active members, not enough for that tier yet.", {
        n: res?.active_members ?? 0,
      }),
    }
    return { ok: false, message: msg[res?.error ?? ""] ?? t("The claim cannot be sent right now. Try again in a moment.") }
  }
  revalidatePath("/groups/" + groupId)
  return { ok: true, amount: res.amount_idr ?? 0 }
}
