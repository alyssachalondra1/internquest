import { cache } from "react"
import { cookies } from "next/headers"
import { isLang, makeT, type Lang, type T, LANG_COOKIE } from "./core"

/* Language of the current request, from the `sloe-lang` cookie. English by default. */
export const getLang = cache(async (): Promise<Lang> => {
  try {
    const v = (await cookies()).get(LANG_COOKIE)?.value
    return isLang(v) ? v : "en"
  } catch {
    return "en"
  }
})

export async function getT(): Promise<T> {
  return makeT(await getLang())
}
