import type { SupabaseClient } from "@supabase/supabase-js"

/* Free plan: a daily allowance that refills at 00:00 WIB — 3 AI actions and 3
   automatic poster reads a day. Paid plans keep a monthly allowance counted in
   gems (Plus 300, Pro 900) with unlimited reads. Top-up gems sit on top of
   either, and are spent only after the allowance is gone. */
export const GEMS_PER_ACTION = 3
export const PLAN_CREDITS: Record<string, number> = { free: 30, plus: 300, pro: 900 }
export const FREE_SHOT_CREDITS = 5
export const FREE_DAILY_ACTIONS = 3
export const FREE_DAILY_READS = 3

export type Quota = {
  plan: string
  credits: number
  topup: number
  shotCredits: number
  /* Free plan only: actions and reads left today, and when the day rolls over. */
  dailyAiLeft: number | null
  dailyReadLeft: number | null
  dailyResetAt: string | null
}

export function planCredits(plan: string | null | undefined): number {
  return PLAN_CREDITS[plan ?? "free"] ?? PLAN_CREDITS.free
}

// Reads the effective remaining quota, accounting for a due monthly reset and,
// on Free, for the daily window.
export async function readQuota(supabase: SupabaseClient, userId: string): Promise<Quota> {
  const base = "plan, ai_credits, ai_shot_credits, credits_reset_at, gems"
  // The daily columns arrive with migration 0008. Until it is applied the query
  // would fail, so fall back to the monthly shape rather than reporting every
  // paid account as Free.
  let data: Record<string, unknown> | null = null
  const withDaily = await supabase
    .from("profiles")
    .select(base + ", daily_ai_used, daily_read_used, daily_reset_at")
    .eq("id", userId)
    .single()
  if (withDaily.error) {
    const monthly = await supabase.from("profiles").select(base).eq("id", userId).single()
    data = (monthly.data as unknown as Record<string, unknown> | null) ?? null
  } else {
    data = (withDaily.data as unknown as Record<string, unknown> | null) ?? null
  }

  const plan = (data?.plan as string | null) ?? "free"
  const topup = (data?.gems as number | null) ?? 0

  if (plan === "free") {
    const dailyReset = (data?.daily_reset_at as string | null) ?? null
    const fresh = !dailyReset || new Date(dailyReset).getTime() <= Date.now()
    const usedAi = fresh ? 0 : ((data?.daily_ai_used as number | null) ?? 0)
    const usedRead = fresh ? 0 : ((data?.daily_read_used as number | null) ?? 0)
    return {
      plan,
      // Free has no monthly allowance any more; only top-up gems are spendable.
      credits: topup,
      topup,
      shotCredits: Math.max(0, FREE_DAILY_READS - usedRead),
      dailyAiLeft: Math.max(0, FREE_DAILY_ACTIONS - usedAi),
      dailyReadLeft: Math.max(0, FREE_DAILY_READS - usedRead),
      dailyResetAt: dailyReset,
    }
  }

  const resetAt = data?.credits_reset_at as string | null
  const resetDue = !resetAt || new Date(resetAt).getTime() <= Date.now()
  const monthly = resetDue ? planCredits(plan) : ((data?.ai_credits as number | null) ?? 0)
  const shotCredits = resetDue ? -1 : ((data?.ai_shot_credits as number | null) ?? -1)

  return {
    plan,
    credits: monthly + topup,
    topup,
    shotCredits,
    dailyAiLeft: null,
    dailyReadLeft: null,
    dailyResetAt: null,
  }
}

// Atomic debit via RPC. Call AFTER a successful AI action. Returns false on failure.
export async function consumeAiCredit(supabase: SupabaseClient, kind: "ai" | "shot"): Promise<boolean> {
  const { error } = await supabase.rpc("consume_ai_credit", { p_kind: kind })
  return !error
}

/* How much is left, in the words the plan actually uses: Free talks in "today",
   paid talk in gems. */
export function quotaLabel(q: Quota): string {
  if (q.dailyAiLeft === null) return `${q.credits} gems`
  return `${q.dailyAiLeft}/${FREE_DAILY_ACTIONS} aksi hari ini`
}

export function readLabel(q: Quota): string {
  if (q.dailyReadLeft === null) return q.shotCredits < 0 ? "unlimited" : `${q.shotCredits} reads`
  return `${q.dailyReadLeft}/${FREE_DAILY_READS} baca hari ini`
}

// Returns a 402 payload when the user is out of quota, else null.
export function quotaBlocked(kind: "ai" | "shot", q: Quota): { error: string; needUpgrade: true } | null {
  if (kind === "shot" && q.shotCredits === 0) {
    return {
      error:
        q.plan === "free"
          ? `You've used today's ${FREE_DAILY_READS} automatic reads. They refill at midnight WIB, or upgrade to Sloe Plus for unlimited reads.`
          : "You've reached your monthly screenshot limit. Upgrade to Sloe Plus for unlimited screenshots.",
      needUpgrade: true,
    }
  }
  // Free spends its daily allowance first; top-up gems only come after that.
  const outOfDaily = q.dailyAiLeft !== null && q.dailyAiLeft === 0
  if ((outOfDaily || q.dailyAiLeft === null) && q.credits < GEMS_PER_ACTION) {
    return {
      error:
        q.plan === "free"
          ? `You've used today's ${FREE_DAILY_ACTIONS} AI actions. They refill at midnight WIB, or top up 10 more for Rp10.000.`
          : "You've used all your AI actions this month. Top up 10 more for Rp10.000, or upgrade to Sloe Plus (100 actions) or Sloe Pro (300 actions).",
      needUpgrade: true,
    }
  }
  return null
}
