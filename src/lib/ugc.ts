/* Kampanye UGC: tingkat hadiah per jumlah views.
   Cermin dari public.ugc_tier_info() di supabase/migrations/0014_ugc_campaign.sql.
   DB tetap yang menentukan hadiah; file ini hanya untuk tampilan dan validasi awal. */

export type UgcTier = "views_2k" | "views_20k" | "views_100k" | "views_500k"
export type UgcPlatform = "tiktok" | "instagram" | "x" | "threads" | "youtube"

export const UGC_TIERS: { id: UgcTier; minViews: number; plan: "plus" | "pro"; days: number; reward: string }[] = [
  { id: "views_2k", minViews: 2_000, plan: "plus", days: 30, reward: "1 month of Sloe Plus" },
  { id: "views_20k", minViews: 20_000, plan: "plus", days: 180, reward: "6 months of Sloe Plus" },
  { id: "views_100k", minViews: 100_000, plan: "pro", days: 365, reward: "1 year of Sloe Pro" },
  { id: "views_500k", minViews: 500_000, plan: "pro", days: 730, reward: "2 years of Sloe Pro" },
]

export const UGC_PLATFORMS: { id: UgcPlatform; label: string }[] = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "x", label: "X (Twitter)" },
  { id: "threads", label: "Threads" },
  { id: "youtube", label: "YouTube" },
]

const HOSTS: Record<UgcPlatform, RegExp> = {
  tiktok: /(^|\.)tiktok\.com$/,
  instagram: /(^|\.)instagram\.com$/,
  x: /(^|\.)(x|twitter)\.com$/,
  threads: /(^|\.)threads\.(net|com)$/,
  youtube: /(^|\.)(youtube\.com|youtu\.be)$/,
}

export function isUgcTier(v: string): v is UgcTier {
  return UGC_TIERS.some((t) => t.id === v)
}

export function isUgcPlatform(v: string): v is UgcPlatform {
  return UGC_PLATFORMS.some((p) => p.id === v)
}

/* Tingkat tertinggi yang dicapai oleh sejumlah views, atau null. */
export function tierForViews(views: number): UgcTier | null {
  let hit: UgcTier | null = null
  for (const t of UGC_TIERS) if (views >= t.minViews) hit = t.id
  return hit
}

export function tierLabel(id: string | null | undefined): string {
  return UGC_TIERS.find((t) => t.id === id)?.reward ?? "-"
}

/* Mengembalikan URL bersih kalau cocok dengan platformnya, selain itu null. */
export function cleanPostUrl(raw: string, platform: UgcPlatform): string | null {
  const s = String(raw ?? "").trim().slice(0, 500)
  let u: URL
  try {
    u = new URL(s)
  } catch {
    return null
  }
  if (u.protocol !== "https:") return null
  if (!HOSTS[platform].test(u.hostname.toLowerCase())) return null
  return u.origin + u.pathname.replace(/\/+$/, "")
}
