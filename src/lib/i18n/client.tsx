"use client"

import { createContext, useContext, useMemo } from "react"
import { makeT, type Lang, type T } from "./core"

const LangContext = createContext<Lang>("en")

/* Set once in the app layout from the cookie, so server and client agree. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>
}

export function useLang(): Lang {
  return useContext(LangContext)
}

export function useT(): T {
  const lang = useContext(LangContext)
  return useMemo(() => makeT(lang), [lang])
}
