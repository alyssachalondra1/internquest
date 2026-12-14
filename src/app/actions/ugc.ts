"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { cleanPostUrl, isUgcPlatform, isUgcTier, tierForViews, UGC_TIERS } from "@/lib/ugc"

export type UgcSubmitResult = { ok: true } | { ok: false; message: string }

const MESSAGES: Record<string, string> = {
  not_logged_in: "Masuk dulu ke akunmu, lalu kirim lagi.",
  bad_platform: "Pilih platform tempat kamu memposting.",
  bad_url: "Link postingan tidak cocok dengan platform yang dipilih. Salin link langsung dari tombol Bagikan.",
  bad_tier: "Pilih tingkat hadiah yang sesuai jumlah views.",
  pending_exists: "Klaimmu sebelumnya masih ditinjau. Tunggu hasilnya dulu ya.",
  too_many: "Kamu sudah mengirim 3 klaim hari ini. Coba lagi besok.",
  duplicate_url: "Postingan ini sudah pernah diklaim.",
  tier_not_higher: "Kamu sudah pernah dapat hadiah di tingkat ini. Klaim lagi saat views naik ke tingkat berikutnya.",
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
    return { ok: false, message: `Views minimal ${UGC_TIERS[0].minViews.toLocaleString("id-ID")} untuk mulai klaim.` }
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
  if (error) return { ok: false, message: "Klaim belum bisa dikirim sekarang. Coba lagi sebentar." }

  const res = (data ?? {}) as { ok?: boolean; error?: string }
  if (!res.ok) return { ok: false, message: MESSAGES[res.error ?? ""] ?? "Klaim belum bisa dikirim." }

  revalidatePath("/profile")
  return { ok: true }
}
