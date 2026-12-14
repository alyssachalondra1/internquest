"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { cleanPostUrl, isUgcPlatform, isUgcTier, tierForViews, UGC_TIERS } from "@/lib/ugc"

export type UgcSubmitResult = { ok: true } | { ok: false; message: string }

const MESSAGES: Record<string, string> = {
  not_logged_in: "Log in first, then send it again.",
  bad_platform: "Choose the platform you posted on.",
  bad_url: "The post link does not match the platform you chose. Copy the link straight from the Share button.",
  bad_tier: "Choose the reward tier that matches your views.",
  pending_exists: "Your previous claim is still being reviewed. Please wait for the result first.",
  too_many: "You have sent 3 claims today. Try again tomorrow.",
  duplicate_url: "This post has already been claimed.",
  tier_not_higher: "You already received this tier. Claim again when your views reach the next one.",
}

/* Mengirim klaim UGC. Semua aturan (satu klaim menunggu, 3 per hari, link unik,
   harus naik tingkat) ada di RPC submit_ugc_claim yang membaca pengguna dari
   auth.uid(). Di sini hanya membersihkan input. */
export async function submitUgcClaim(input: {
  platform: string
  postUrl: string
  views: number
}): Promise<UgcSubmitResult> {
  const platform = String(input?.platform ?? "").toLowerCase()
  if (!isUgcPlatform(platform)) return { ok: false, message: MESSAGES.bad_platform }

  const url = cleanPostUrl(String(input?.postUrl ?? ""), platform)
  if (!url) return { ok: false, message: MESSAGES.bad_url }

  const views = Math.max(0, Math.min(2_000_000_000, Math.floor(Number(input?.views) || 0)))
  const tier = tierForViews(views)
  if (!tier || !isUgcTier(tier)) {
    return { ok: false, message: `You need at least ${UGC_TIERS[0].minViews.toLocaleString("en-US")} views to claim.` }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: MESSAGES.not_logged_in }

  const { data, error } = await supabase.rpc("submit_ugc_claim", {
    p_platform: platform,
    p_post_url: url,
    p_tier: tier,
    p_views: views,
  })
  if (error) return { ok: false, message: "The claim cannot be sent right now. Try again in a moment." }

  const res = (data ?? {}) as { ok?: boolean; error?: string }
  if (!res.ok) return { ok: false, message: MESSAGES[res.error ?? ""] ?? "The claim could not be sent." }

  revalidatePath("/profile")
  return { ok: true }
}
