import { unstable_cache } from "next/cache"
import { createClient as createAnonClient } from "@supabase/supabase-js"

/* Public, cached reads for the landing page. They use the anon key with no
   session (same rows a logged-out visitor may read), so they can be cached and
   shared between visitors instead of hitting Supabase on every page view. */

/** Below this many accounts the landing page hides the live counter: a small
    number reads as an empty product, not as proof. */
export const MIN_PUBLIC_USER_COUNT = 100

function anon() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  return createAnonClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

/** Exact number of accounts, via the public_user_count() RPC (migration 0013).
    Null when the RPC is missing or the call fails: never faked. */
export const getPublicUserCount = unstable_cache(
  async (): Promise<number | null> => {
    const db = anon()
    if (!db) return null
    const { data, error } = await db.rpc("public_user_count")
    if (error || data === null || data === undefined) return null
    const n = Number(data)
    return Number.isFinite(n) ? n : null
  },
  ["public-user-count"],
  { revalidate: 600 },
)

export type PublicTestimonial = { id: string; display_name: string; rating: number; body: string }

export const getPublicTestimonials = unstable_cache(
  async (): Promise<PublicTestimonial[]> => {
    const db = anon()
    if (!db) return []
    const { data, error } = await db
      .from("testimonials")
      .select("id, display_name, rating, body, created_at")
      .order("created_at", { ascending: false })
      .limit(24)
    if (error || !data) return []
    return data as PublicTestimonial[]
  },
  ["public-testimonials"],
  { revalidate: 300, tags: ["testimonials"] },
)
