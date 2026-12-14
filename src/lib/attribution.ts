/* Signup attribution: which link brought an account in.
   The landing page stores the first set of utm_* values it sees in a
   first-party cookie; once the visitor is signed in, the app copies it onto the
   profile through set_signup_attribution (first touch wins, written once).
   No third-party tracking: the cookie never leaves sloe.my.id. */

export const ATTR_COOKIE = "sloe_attr"
export const ATTR_DONE_COOKIE = "sloe_attr_done"
export const ATTR_MAX_AGE = 60 * 60 * 24 * 90 // 90 days

export type Attribution = {
  source: string
  medium?: string
  campaign?: string
  content?: string
}

const clean = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined
  const s = v.trim().toLowerCase().slice(0, 64)
  return /^[a-z0-9._\-]+$/.test(s) ? s : undefined
}

/** Whitelists and normalises an attribution object from any untrusted input. */
export function parseAttribution(raw: unknown): Attribution | null {
  if (!raw || typeof raw !== "object") return null
  const o = raw as Record<string, unknown>
  const source = clean(o.source)
  if (!source) return null
  return { source, medium: clean(o.medium), campaign: clean(o.campaign), content: clean(o.content) }
}
