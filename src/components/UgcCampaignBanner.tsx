"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Mascot } from "@/components/Mascot"
import { Icon } from "@/components/Icons"
import { UGC_TIERS } from "@/lib/ugc"
import { useT } from "@/lib/i18n/client"

/* Pita kampanye UGC di bagian atas semua halaman aplikasi, supaya pengguna tahu
   mereka bisa dapat Plus/Pro gratis dengan memposting soal Sloe.
   - Tidak tampil di /profile (kartu klaimnya sudah ada di sana).
   - Ditutup = tersembunyi 7 hari (per browser, localStorage).
   - Baru dirender setelah mount, jadi tidak ada beda isi server dan klien. */
const KEY = "sloe:ugc-banner-hidden-until"
const HIDE_MS = 7 * 24 * 60 * 60 * 1000

const EVT = "sloe:ugc-banner"

function isHidden(): boolean {
  try {
    return Number(localStorage.getItem(KEY) || 0) > Date.now()
  } catch {
    return false
  }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(EVT, cb)
    window.removeEventListener("storage", cb)
  }
}

export function UgcCampaignBanner() {
  const t = useT()
  const pathname = usePathname()
  // Server dan render pertama menganggap tersembunyi, lalu browser membaca localStorage.
  const hidden = useSyncExternalStore(subscribe, isHidden, () => true)

  if (hidden || pathname?.startsWith("/profile")) return null

  function close() {
    try {
      localStorage.setItem(KEY, String(Date.now() + HIDE_MS))
    } catch {}
    window.dispatchEvent(new Event(EVT))
  }

  const first = UGC_TIERS[0]
  const top = UGC_TIERS[UGC_TIERS.length - 1]
  return (
    <div className="iq-ugcband" role="region" aria-label={t("Sloe creator campaign")}>
      <span className="iq-ugcband__momo" aria-hidden="true">
        <Mascot src="/momoface5.png" fluid alt="" />
      </span>
      <p className="iq-ugcband__txt">
        <b>{t("Post about Sloe, get Premium free.")}</b>{" "}
        <span>
          {t("Pass {a} views for {ra}, up to {rb} at {b} views.", {
            a: first.minViews.toLocaleString("en-US"),
            ra: t(first.reward),
            rb: t(top.reward),
            b: top.minViews.toLocaleString("en-US"),
          })}
        </span>
      </p>
      <Link className="iq-btn iq-btn--primary iq-btn--sm" href="/profile#campaign">
        {t("Join the campaign")}
      </Link>
      <button className="iq-ugcband__x" onClick={close} aria-label={t("Hide for 7 days")}>
        <Icon name="ic-close" className="ic ic-16" />
      </button>
    </div>
  )
}
