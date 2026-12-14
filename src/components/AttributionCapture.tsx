"use client"

import { useEffect } from "react"
import { ATTR_COOKIE, ATTR_MAX_AGE, parseAttribution } from "@/lib/attribution"

/* Remembers the first utm_* values a visitor arrives with (sloe.my.id/tt,
   /ig, KOL links), so the app can record which channel brought the account in.
   First touch wins: an existing cookie is never overwritten. */
export function AttributionCapture() {
  useEffect(() => {
    try {
      if (document.cookie.split("; ").some((c) => c.startsWith(ATTR_COOKIE + "="))) return
      const q = new URLSearchParams(window.location.search)
      const attr = parseAttribution({
        source: q.get("utm_source") ?? q.get("ref") ?? undefined,
        medium: q.get("utm_medium") ?? undefined,
        campaign: q.get("utm_campaign") ?? undefined,
        content: q.get("utm_content") ?? undefined,
      })
      if (!attr) return
      const value = encodeURIComponent(JSON.stringify(attr))
      document.cookie = `${ATTR_COOKIE}=${value}; Max-Age=${ATTR_MAX_AGE}; Path=/; SameSite=Lax`
    } catch {
      /* cookies disabled: attribution is optional */
    }
  }, [])
  return null
}
