"use client"

import { useEffect } from "react"
import { recordAttribution } from "@/app/actions/attribution"
import { ATTR_COOKIE, ATTR_DONE_COOKIE, ATTR_MAX_AGE } from "@/lib/attribution"

function readCookie(name: string): string | null {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(name + "="))
  return hit ? hit.slice(name.length + 1) : null
}

/* Runs inside the signed-in app: copies the landing-page attribution cookie
   onto the profile once, then marks it done so it is not sent again. */
export function AttributionSync() {
  useEffect(() => {
    try {
      if (readCookie(ATTR_DONE_COOKIE)) return
      const raw = readCookie(ATTR_COOKIE)
      if (!raw) return
      let parsed: unknown = null
      try {
        parsed = JSON.parse(decodeURIComponent(raw))
      } catch {
        parsed = null
      }
      void recordAttribution(parsed).finally(() => {
        document.cookie = `${ATTR_DONE_COOKIE}=1; Max-Age=${ATTR_MAX_AGE}; Path=/; SameSite=Lax`
      })
    } catch {
      /* attribution is optional */
    }
  }, [])
  return null
}
