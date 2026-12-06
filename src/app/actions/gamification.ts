"use server"

import { createClient } from "@/lib/supabase/server"
import { computeBadges } from "@/lib/achievements"

/** Award XP to the current user via the add_xp RPC (also recomputes level). */
export async function addXp(amount: number) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return
  await supabase.rpc("add_xp", { p_user: user.id, p_amount: amount })
}

/**
 * Daily streak: counts one visit per calendar day (Asia/Jakarta). Opening the
 * app on consecutive days grows the streak; a missed day resets it to 1.
 * A streak is a stat only — it never grants AI actions. Safe to call on every
 * page load: it only writes once per day.
 */
export async function touchStreak() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return
    const { data, error } = await supabase
      .from("profiles")
      .select("streak_count, last_active_date")
      .eq("id", user.id)
      .single()
    if (error) return
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
    const last = (data as any)?.last_active_date as string | null
    if (last === today) return
    const prevStreak = (data?.streak_count as number | null) ?? 0
    const diff = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86400000) : 0
    const streak = diff === 1 ? prevStreak + 1 : 1
    await supabase
      .from("profiles")
      .update({ streak_count: streak, last_active_date: today })
      .eq("id", user.id)
  } catch {
    // profiles.last_active_date may not exist yet; ignore until migrated
  }
}

/**
 * Returns the keys of achievements the user has unlocked but has NOT seen yet.
 * Powers the sidebar count badge and the achievement unlock popup.
 */
export async function getUnseenAchievements(): Promise<string[]> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return []
    const { data: profile } = await supabase
      .from("profiles")
      .select("level, streak_count, last_seen_achievements")
      .eq("id", user.id)
      .single()
    const { data: internships } = await supabase
      .from("internships")
      .select("status")
      .eq("user_id", user.id)
    const { count: genCount } = await supabase
      .from("ai_generations")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
    const statuses = ((internships || []) as Array<{ status: string }>).map((i) => i.status)
    const badges = computeBadges({
      level: (profile?.level as number | null) ?? 1,
      streak: (profile?.streak_count as number | null) ?? 0,
      gens: genCount ?? 0,
      statuses,
    })
    const unlocked = badges.filter((b) => b.on).map((b) => b.key)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const seen = Array.isArray((profile as any)?.last_seen_achievements)
      ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ((profile as any).last_seen_achievements as string[])
      : []
    return unlocked.filter((k) => !seen.includes(k))
  } catch {
    return []
  }
}

/** Marks all currently-unlocked achievements as seen (clears the count badge). */
export async function markAchievementsSeen() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return
    const { data: profile } = await supabase
      .from("profiles")
      .select("level, streak_count")
      .eq("id", user.id)
      .single()
    const { data: internships } = await supabase
      .from("internships")
      .select("status")
      .eq("user_id", user.id)
    const { count: genCount } = await supabase
      .from("ai_generations")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
    const statuses = ((internships || []) as Array<{ status: string }>).map((i) => i.status)
    const badges = computeBadges({
      level: (profile?.level as number | null) ?? 1,
      streak: (profile?.streak_count as number | null) ?? 0,
      gens: genCount ?? 0,
      statuses,
    })
    const unlocked = badges.filter((b) => b.on).map((b) => b.key)
    await supabase.from("profiles").update({ last_seen_achievements: unlocked }).eq("id", user.id)
  } catch {
    // profiles.last_seen_achievements may not exist yet; ignore until migrated
  }
}
