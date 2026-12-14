/* Group Creator Program: owners of groups with many active members are paid in rupiah.
   Mirror of public.creator_reward_tier_info() in supabase/migrations/0015. The database
   decides; this file is for display only. Amounts are totals per group: moving up a
   tier pays the difference. */

export type CreatorTier = "members_50" | "members_150" | "members_500"

export const CREATOR_TIERS: { id: CreatorTier; minMembers: number; amountIdr: number }[] = [
  { id: "members_50", minMembers: 50, amountIdr: 25_000 },
  { id: "members_150", minMembers: 150, amountIdr: 75_000 },
  { id: "members_500", minMembers: 500, amountIdr: 250_000 },
]

/* What counts as an active member, shown to owners in plain words. */
export const ACTIVE_MEMBER_RULE =
  "An active member has been in the group for at least 3 days, has a verified email, and has saved at least one job to their own tracker. You do not count."

export function isCreatorTier(v: string): v is CreatorTier {
  return CREATOR_TIERS.some((t) => t.id === v)
}

export function creatorTier(id: string | null | undefined) {
  return CREATOR_TIERS.find((t) => t.id === id) ?? null
}

export function rupiah(n: number): string {
  return "Rp" + Math.round(n).toLocaleString("id-ID")
}

export type CreatorStatus = {
  active_members: number
  total_members: number
  member_cap: number | null
  paid_rank: number
  paid_amount: number
  pending_tier: CreatorTier | null
  claimable_tier: CreatorTier | null
  next_tier: CreatorTier | null
  old_enough: boolean
  official: boolean
}

export type GroupLimits = {
  plan: "free" | "plus" | "pro"
  create_limit: number
  created: number
  join_limit: number
  joined: number
  member_limit: number
}
