import "dotenv/config"
import { ID } from "../../../src/lib/i18n/id"

export const BASE_URL = (process.env.SLOE_BASE_URL || "https://sloe.my.id").replace(/\/$/, "")
export const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@sloe.my.id"
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || ""
export const LANG = process.env.SLOE_LANG === "en" ? "en" : "id"

/* The app's English text, as the person sees it in the chosen language. Same
   dictionary the app uses, so selectors follow the UI copy. */
export function T(en: string): string {
  return LANG === "id" ? (ID[en] ?? en) : en
}

/* Things the recordings should not show: the campaign banner, the review prompt,
   and the daily streak and level-up popups. Set before any page script runs. */
export const QUIET_STORAGE: Record<string, string> = {
  "sloe:ugc-banner-hidden-until": String(Date.now() + 30 * 864e5),
  "sloe:reviewed": "1",
  "sloe:review-prompt-last": String(Date.now()),
  "sloe:level-seen": "6",
  ["sloe:streak-pop:" + new Date().toLocaleDateString("en-CA")]: "1",
  "sloe-theme": "light",
  "iq-sound": "off",
}

/* Init script as a string (tsx would add helpers a page does not have). */
export function quietScript(): string {
  return "try{var d=" + JSON.stringify(QUIET_STORAGE) + ";for(var k in d){localStorage.setItem(k,d[k])}}catch(e){}"
}
