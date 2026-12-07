import type { SupabaseClient } from "@supabase/supabase-js"

/* Free plan: a daily allowance that refills at 00:00 WIB — 3 AI actions and 3
   automatic poster reads a day. Paid plans keep a monthly allowance of AI
   actions (Plus 100, Pro 300) with unlimited reads. Purchased top-up actions
   sit on top of either, and are spent only after the allowance is gone. */
export const PLAN_CREDITS: Record<string, number> = { free: 10, plus: 100, pro: 300 }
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
  /* Paid plans only: when the current subscription month ends. Null on Free. */
  planEndsAt: string | null
}

export function planCredits(plan: string | null | undefined): number {
  return PLAN_CREDITS[plan ?? "free"] ?? PLAN_CREDITS.free
}

// Reads the effective remaining quota, accounting for a due monthly reset and,
// on Free, for the daily window.
export async function readQuota(supabase: SupabaseClient, userId: string): Promise<Quota> {
  const core = "plan, ai_credits, ai_shot_credits, credits_reset_at"
  const daily = ", daily_ai_used, daily_read_used, daily_reset_at"
  /* The top-up column is `topup_actions` from migration 0009 (it was `gems`
     before) and the daily columns arrive with 0008. Try the newest shape first
     and fall back one step at a time, so the app keeps working until each
     migration is applied instead of reporting every account as Free. */
  let data: Record<string, unknown> | null = null
  let topupCol = "topup_actions"
  const shapes: Array<[string, boolean]> = [
    ["topup_actions", true],
    ["topup_actions", false],
    ["gems", true],
    ["gems", false],
  ]
  for (const [col, withDaily] of shapes) {
    const { data: row, error } = await supabase
      .from("profiles")
      .select(core + ", " + col + (withDaily ? daily : ""))
      .eq("id", userId)
      .single()
    if (!error) {
      data = (row as unknown as Record<string, unknown> | null) ?? null
      topupCol = col
      break
    }
  }

  const storedPlan = (data?.plan as string | null) ?? "free"
  const resetAt = (data?.credits_reset_at as string | null) ?? null
  /* Before migration 0009 the stored unit is gems (3 gems = 1 action), so a
     balance read from the old column is converted: the number the UI shows is
     actions either way, and a deploy that lands before the SQL is not wrong. */
  const toActions = (n: number) => (topupCol === "gems" ? Math.floor(n / 3) : n)
  const topup = toActions((data?.[topupCol] as number | null) ?? 0)

  /* A paid plan is effective only while its month is running; an elapsed one has
     lapsed back to Free (migration 0010). The app must show what the debit RPC
     enforces, so a lapsed account is treated as Free here too. */
  const paidActive = storedPlan !== "free" && !!resetAt && new Date(resetAt).getTime() > Date.now()

  if (!paidActive) {
    const dailyReset = (data?.daily_reset_at as string | null) ?? null
    const fresh = !dailyReset || new Date(dailyReset).getTime() <= Date.now()
    const usedAi = fresh ? 0 : ((data?.daily_ai_used as number | null) ?? 0)
    const usedRead = fresh ? 0 : ((data?.daily_read_used as number | null) ?? 0)
    return {
      plan: "free",
      // Free has no monthly allowance; only the daily window and top-up actions.
      credits: topup,
      topup,
      shotCredits: Math.max(0, FREE_DAILY_READS - usedRead),
      dailyAiLeft: Math.max(0, FREE_DAILY_ACTIONS - usedAi),
      dailyReadLeft: Math.max(0, FREE_DAILY_READS - usedRead),
      dailyResetAt: dailyReset,
      planEndsAt: null,
    }
  }

  return {
    plan: storedPlan,
    // The allowance is written by apply_paid_pass and debited in place; read it
    // as-is — the monthly refill is gone, the period gate above replaces it.
    credits: toActions((data?.ai_credits as number | null) ?? 0) + topup,
    topup,
    shotCredits: (data?.ai_shot_credits as number | null) ?? -1,
    dailyAiLeft: null,
    dailyReadLeft: null,
    dailyResetAt: null,
    planEndsAt: resetAt,
  }
}

// Atomic debit via RPC. Call AFTER a successful AI action. Returns false on failure.
export async function consumeAiCredit(supabase: SupabaseClient, kind: "ai" | "shot"): Promise<boolean> {
  const { error } = await supabase.rpc("consume_ai_credit", { p_kind: kind })
  return !error
}

/* How much is left, in the words the plan actually uses: Free talks in "today",
   paid talk in AI actions. */
export function quotaLabel(q: Quota): string {
  if (q.dailyAiLeft === null) return `${q.credits} AI actions`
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
  // Free spends its daily allowance first; top-up actions only come after that.
  const outOfDaily = q.dailyAiLeft !== null && q.dailyAiLeft === 0
  if ((outOfDaily || q.dailyAiLeft === null) && q.credits < 1) {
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
