"use server"

import { createClient } from "@/lib/supabase/server"
import { parseAttribution } from "@/lib/attribution"

/* Copies the visitor's first-touch utm_* values onto their own profile.
   The user comes from the session, the values are whitelisted, and the RPC
   writes only when the profile has no attribution yet. Before migration 0013
   runs the RPC does not exist and this quietly does nothing. */
export async function recordAttribution(raw: unknown): Promise<{ ok: boolean }> {
  const attr = parseAttribution(raw)
  if (!attr) return { ok: false }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false }
  const { error } = await supabase.rpc("set_signup_attribution", {
    p_source: attr.source,
    p_medium: attr.medium ?? null,
    p_campaign: attr.campaign ?? null,
    p_content: attr.content ?? null,
  })
  return { ok: !error }
}
