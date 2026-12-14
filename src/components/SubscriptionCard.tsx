"use client"

import { useState } from "react"
import Link from "next/link"
import { PromoCodeForm } from "@/components/PromoCodeForm"
import { UpgradeButton } from "@/components/UpgradeButton"
import { Icon } from "@/components/Icons"
import { csx } from "@/lib/csx"
import { fmtDate, rupiah, PLAN_PRICE, type SubPlanId } from "@/lib/plans"

const PLAN_NAME: Record<string, string> = { free: "Free", plus: "Sloe Plus", pro: "Sloe Pro" }

/* Opsi upgrade di Profile. Isi mengikuti halaman harga (lib/plans + quota). */
const OPTIONS: { id: SubPlanId; name: string; perks: string[] }[] = [
  { id: "plus", name: "Sloe Plus", perks: ["100 aksi AI per bulan", "Baca screenshot tanpa batas", "Portfolio builder, surat lamaran, email HR"] },
  { id: "pro", name: "Sloe Pro", perks: ["300 aksi AI per bulan", "Grup tanpa batas", "Duluan mencoba fitur AI baru"] },
]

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
  upgrade,
}: {
  plan: string
  planEndsAt: string | null
  discountPercent: number
  credits: number
  dailyLeft: number | null
  dailyLimit?: number
  /** Harga dari server (diskon akun + prorata sudah dihitung). */
  upgrade?: { checkoutLive: boolean; plus: number; pro: number }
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

      {activePlan !== "pro" && (
        <div className="iq-upgrade mt-4" id="upgrade">
          <h4 className="iq-upgrade__title">Tingkatkan paket</h4>
          <div className="iq-upgrade__grid">
            {OPTIONS.filter((o) => isFree || o.id === "pro").map((o) => {
              const price = upgrade ? upgrade[o.id] : PLAN_PRICE[o.id]
              const prorata = activePlan === "plus" && o.id === "pro"
              return (
                <div key={o.id} className={"iq-upgrade__opt" + (o.id === "plus" ? " is-hot" : "")}>
                  <div className="iq-upgrade__head">
                    <b>{o.name}</b>
                    <span className="iq-upgrade__price">
                      {price < PLAN_PRICE[o.id] && <s>{rupiah(PLAN_PRICE[o.id])}</s>} {rupiah(price)}
                      <small>{prorata ? " selisih sisa bulan" : " / bulan"}</small>
                    </span>
                  </div>
                  <ul>
                    {o.perks.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  {upgrade?.checkoutLive ? (
                    <UpgradeButton
                      plan={o.id}
                      label={prorata ? "Upgrade ke Pro" : "Pilih " + o.name.replace("Sloe ", "")}
                      featured={o.id === "plus" || prorata}
                    />
                  ) : (
                    <Link className="iq-btn iq-btn--ghost iq-btn--sm" href="/pricing">
                      Lihat di halaman harga
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
          {upgrade?.checkoutLive && (
            <div className="row mt-3" style={csx("gap:8px;align-items:center;flex-wrap:wrap")}>
              <span className="muted" style={csx("font-size:13px;flex:1;min-width:180px")}>
                Cuma butuh sedikit aksi lagi? Top-up 10 aksi AI seharga Rp10.000, paketmu tidak berubah.
              </span>
              <UpgradeButton plan="topup" label="Top-up 10 aksi" />
            </div>
          )}
        </div>
      )}

      {isFree && (
        <div className="mt-4">
          <PromoCodeForm loggedIn />
        </div>
      )}

      <div className="row mt-4" style={csx("gap:8px;flex-wrap:wrap")}>
        <Link className="iq-btn iq-btn--ghost iq-btn--sm" href="/pricing">
          Bandingkan semua paket
        </Link>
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
