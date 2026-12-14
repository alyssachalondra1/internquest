"use client"

import { useEffect, useState } from "react"
import { SLOE_TIPS } from "@/lib/tips"
import { useT } from "@/lib/i18n/client"

/* Tips penggunaan Sloe saat menunggu lama (pindah halaman, AI bekerja).
   - Muncul setelah `delayMs`, jadi muatan yang cepat tidak berkedip.
   - Berganti tiap `everyMs` dengan fade halus. Reduced motion: tanpa fade.
   - `active={false}` menyembunyikannya (untuk tombol yang sedang memproses). */
export function LoadingTips({
  active = true,
  delayMs = 1200,
  everyMs = 4500,
  compact = false,
}: {
  active?: boolean
  delayMs?: number
  everyMs?: number
  compact?: boolean
}) {
  const t = useT()
  const [i, setI] = useState<number | null>(null)

  useEffect(() => {
    if (!active) return
    const start = Math.floor(Math.random() * SLOE_TIPS.length)
    let rot: number | undefined
    const show = window.setTimeout(() => {
      setI(start)
      rot = window.setInterval(() => setI((v) => ((v ?? start) + 1) % SLOE_TIPS.length), everyMs)
    }, delayMs)
    return () => {
      window.clearTimeout(show)
      if (rot) window.clearInterval(rot)
      setI(null)
    }
  }, [active, delayMs, everyMs])

  if (!active || i === null) return null
  return (
    <p className={"iq-tips" + (compact ? " iq-tips--compact" : "")} role="status" aria-live="polite">
      <b>{t("Momo tip")}</b>
      <span key={i} className="iq-tips__txt">
        {t(SLOE_TIPS[i])}
      </span>
    </p>
  )
}
