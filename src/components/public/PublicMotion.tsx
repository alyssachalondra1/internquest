"use client"

import { useEffect } from "react"

/* Gerak halaman publik (landing dan harga), dari desain referensi:
   1. Warna latar halaman berubah halus mengikuti section yang sedang dilihat
      (atribut data-bg di tiap section; data-bg-dark untuk tema gelap).
   2. Elemen bertanda data-rv muncul dengan geser pelan saat masuk layar,
      bergiliran per saudara (maks 5 x 120 ms).
   Tidak berjalan sama sekali bila pengguna memilih reduced motion: elemen
   langsung tampil dan latar tetap satu warna. */
export function PublicMotion({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId)
    if (!root) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const secs = Array.from(root.querySelectorAll<HTMLElement>("[data-bg]"))
    const isDark = () => document.documentElement.dataset.theme === "dark"
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16))
    const sm = (t: number) => {
      const x = Math.max(0, Math.min(1, t))
      return x * x * (3 - 2 * x)
    }
    let tick = false
    function paint() {
      tick = false
      if (!root || secs.length === 0) return
      const cols = secs.map((n) => hex((isDark() ? n.dataset.bgDark : n.dataset.bg) || "#ffffff"))
      const y = window.innerHeight * 0.6
      const w = Math.max(240, window.innerHeight * 0.4)
      let c = cols[0].slice()
      for (let i = 1; i < secs.length; i++) {
        const top = secs[i].getBoundingClientRect().top
        const t = sm((y - (top - w)) / (2 * w))
        c = c.map((v, k) => v + (cols[i][k] - v) * t)
      }
      root.style.backgroundColor = "rgb(" + c.map(Math.round).join(",") + ")"
    }
    const req = () => {
      if (!tick) {
        tick = true
        requestAnimationFrame(paint)
      }
    }
    const themeWatch = new MutationObserver(req)
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
    if (!reduce) {
      window.addEventListener("scroll", req, { passive: true })
      window.addEventListener("resize", req)
    }
    paint()

    let io: IntersectionObserver | null = null
    if (!reduce && "IntersectionObserver" in window) {
      root.classList.add("slp-js")
      const els = Array.from(root.querySelectorAll<HTMLElement>("[data-rv]"))
      for (const el of els) {
        const sib = Array.from(el.parentElement?.children ?? []).filter((c) => (c as HTMLElement).dataset.rv !== undefined)
        el.dataset.d = String(Math.min(sib.indexOf(el), 5) * 120)
        el.classList.add("slp-rv")
      }
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            const el = e.target as HTMLElement
            if (e.isIntersecting) {
              el.style.transitionDelay = (el.dataset.d || "0") + "ms"
              el.classList.remove("is-above")
              el.classList.add("is-in")
              window.setTimeout(() => {
                el.style.transitionDelay = ""
              }, 2200)
            } else {
              el.style.transitionDelay = ""
              el.classList.remove("is-in")
              el.classList.toggle("is-above", e.boundingClientRect.top < 0)
            }
          }
        },
        { threshold: 0.12, rootMargin: "0px 0px -4% 0px" },
      )
      els.forEach((el) => io!.observe(el))
    }

    return () => {
      window.removeEventListener("scroll", req)
      window.removeEventListener("resize", req)
      themeWatch.disconnect()
      io?.disconnect()
    }
  }, [rootId])

  return null
}
