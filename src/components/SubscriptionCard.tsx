"use client"

import { useState } from "react"
import Link from "next/link"
import { PromoCodeForm } from "@/components/PromoCodeForm"
import { Icon } from "@/components/Icons"
import { csx } from "@/lib/csx"
import { fmtDate, rupiah, type SubPlanId } from "@/lib/plans"

const PLAN_NAME: Record<string, string> = { free: "Free", plus: "Sloe Plus", pro: "Sloe Pro" }

/* Subscription block on the Profile page (T12): what the account is on, how long
   it runs, where the AI actions come from, and a short education pop-up so the
   rules (no rebuying the same plan this month, prorated upgrades) are visible. */
export function SubscriptionCard({
  plan,
  planEndsAt,
  discountPercent,
  credits,
  dailyLeft,
  dailyLimit = 3,
}: {
  plan: string
  planEndsAt: string | null
  discountPercent: number
  credits: number
  dailyLeft: number | null
  dailyLimit?: number
}) {
  const [open, setOpen] = useState(false)
  const isFree = plan === "free"
  const paid = !isFree
  const activePlan = paid ? (plan as SubPlanId) : null

  const status = isFree
    ? "Upgrade tersedia — Plus atau Pro, bayar satu bulan."
    : activePlan === "plus"
      ? "Bisa upgrade ke Pro kapan saja: langsung aktif, hanya bayar selisih prorata."
      : "Pro adalah paket tertinggi. Tetap aktif sampai masa berakhir."

  return (
    <div className="iq-card iq-card__pad">
      <div className="row" style={csx("justify-content:space-between;align-items:center")}>
        <h3 style={csx("margin:0")}>Subscription</h3>
        <span className={"iq-chip " + (paid ? "iq-chip--blue" : "")}>{PLAN_NAME[plan] ?? plan}</span>
      </div>

      <div className="mt-4">
        <div className="iq-field">
          <span className="iq-field__k">Plan</span>
          <span className="iq-field__v">{PLAN_NAME[plan] ?? plan}</span>
        </div>
        <div className="iq-field">
          <span className="iq-field__k">Masa berlaku</span>
          <span className="iq-field__v">{planEndsAt ? `s/d ${fmtDate(planEndsAt)}` : "—"}</span>
        </div>
        <div className="iq-field">
          <span className="iq-field__k">AI Actions</span>
          <span className="iq-field__v">
            {isFree ? `${dailyLeft ?? 0}/${dailyLimit} aksi hari ini` : `${credits} aksi bulan ini`}
          </span>
        </div>
        {discountPercent > 0 && (
          <div className="iq-field">
            <span className="iq-field__k">Diskon akun</span>
            <span className="iq-field__v">{discountPercent}% off</span>
          </div>
        )}
        <div className="iq-field" style={csx("border-bottom:none")}>
          <span className="iq-field__k">Status</span>
          <span className="iq-field__v" style={csx("max-width:60%")}>{status}</span>
        </div>
      </div>

      {isFree && (
        <div className="mt-4">
          <PromoCodeForm loggedIn />
        </div>
      )}

      <div className="row mt-4" style={csx("gap:8px;flex-wrap:wrap")}>
        {activePlan !== "pro" && (
          <Link className="iq-btn iq-btn--primary iq-btn--sm" href="/pricing">
            {isFree ? "Lihat paket" : "Upgrade ke Pro"}
          </Link>
        )}
        <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={() => setOpen(true)}>
          <Icon name="ic-doc" className="ic ic-16" /> How subscriptions work
        </button>
      </div>

      {open && (
        <div className="iq-modal-scrim is-open" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="iq-modal" role="dialog" aria-label="How subscriptions work" style={csx("max-width:520px")}>
            <div className="iq-modal__head">
              <h3>Cara kerja langganan Sloe</h3>
              <button className="iq-modal__x" onClick={() => setOpen(false)} aria-label="Tutup">
                <Icon name="ic-close" className="ic ic-16" />
              </button>
            </div>
            <div className="iq-modal__body">
              <ul className="stack-3" style={csx("list-style:none;padding:0;margin:0")}>
                <li className="iq-justify">
                  <b>Berjalan satu bulan, tidak otomatis.</b> Setiap pembelian membuka masa berlaku satu bulan penuh.
                  Tanggal berakhir terlihat di halaman ini; perpanjang sendiri saat mendekati akhir.
                </li>
                <li className="iq-justify">
                  <b>Paket yang sama tidak bisa dibeli dua kali dalam bulan yang sedang berjalan.</b> Kalau paketmu
                  masih aktif, tombolnya terkunci sampai masa itu selesai — supaya kamu tidak membayar dua kali.
                </li>
                <li className="iq-justify">
                  <b>Upgrade kapan saja.</b> Naik dari Plus ke Pro langsung aktif; kamu hanya membayar selisih harga
                  secara prorata untuk sisa bulan, dan tanggal berakhir tidak berubah.
                </li>
                <li className="iq-justify">
                  <b>AI Actions.</b> Free dapat 3 aksi per hari (reset 00:00 WIB). Plus 100 dan Pro 300 per bulan.
                  Top-up 10 aksi bisa ditambahkan kapan saja tanpa mengubah paket.
                </li>
                {discountPercent > 0 && (
                  <li className="iq-justify">
                    <b>Diskon akunmu: {discountPercent}%.</b> Harga coret di halaman harga sudah memperhitungkan
                    potongan ini — contoh Plus {rupiah(Math.round(19900 * (1 - discountPercent / 100)))} dari Rp19.900.
                  </li>
                )}
              </ul>
              <div className="row" style={csx("justify-content:flex-end;margin-top:16px")}>
                <button className="iq-btn iq-btn--primary" onClick={() => setOpen(false)}>Mengerti</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
