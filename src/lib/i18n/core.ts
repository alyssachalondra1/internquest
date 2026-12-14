/* Sloe app language. The app is written in English and English text is the key:
   t("Groups") returns the Indonesian line from ID when the person chose Indonesian,
   and the English text itself otherwise (so a missing entry never breaks a page).
   The choice lives in the `sloe-lang` cookie (read on the server) and in
   localStorage under the same name (read by the login page). English is the default. */
import { ID, ID_PATTERNS } from "./id"

export type Lang = "en" | "id"
export const LANG_COOKIE = "sloe-lang"
export const LANG_EVENT = "sloe:lang"

export type Vars = Record<string, string | number>
export type T = (en: string, vars?: Vars) => string

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "id"
}

function fill(s: string, vars?: Vars): string {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

function toId(en: string): string {
  const hit = ID[en]
  if (hit !== undefined) return hit
  for (const [re, out] of ID_PATTERNS) {
    const m = en.match(re)
    if (m) return out.replace(/\$(\d)/g, (_, i: string) => ID[m[Number(i)]] ?? m[Number(i)] ?? "")
  }
  return en
}

export function translate(lang: Lang, en: string, vars?: Vars): string {
  return fill(lang === "id" ? toId(en) : en, vars)
}

export function makeT(lang: Lang): T {
  return (en, vars) => translate(lang, en, vars)
}

/* Number and date formatting that follows the language. */
export function locale(lang: Lang): string {
  return lang === "id" ? "id-ID" : "en-US"
}

/* Client side: remember the choice in both places and tell open pages. */
export function storeLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_COOKIE, lang)
  } catch {}
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`
  try {
    window.dispatchEvent(new Event(LANG_EVENT))
  } catch {}
}
