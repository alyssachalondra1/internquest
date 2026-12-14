"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { submitUgcClaim } from "@/app/actions/ugc"
import { tierForViews, tierLabel, UGC_PLATFORMS, UGC_TIERS } from "@/lib/ugc"
import { fmtDate } from "@/lib/plans"
import { csx } from "@/lib/csx"

export type UgcClaimRow = {
  id: string
  platform: string
  post_url: string
  claimed_tier: string
  status: "pending" | "approved" | "rejected"
  granted_tier: string | null
  review_note: string | null
  created_at: string
}

const STATUS: Record<UgcClaimRow["status"], string> = {
  pending: "Ditinjau",
  approved: "Disetujui",
  rejected: "Ditolak",
}

/* Kartu kampanye UGC di Profile: aturan singkat, tingkat hadiah, form klaim,
   dan riwayat klaim milik pengguna. Hadiah diberikan setelah tim meninjau. */
export function UgcCampaignCard({ claims }: { claims: UgcClaimRow[] }) {
  const router = useRouter()
  const [platform, setPlatform] = useState("tiktok")
  const [url, setUrl] = useState("")
  const [views, setViews] = useState("")
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null)

  const viewsNum = Number(views.replace(/\D/g, "")) || 0
  const tier = tierForViews(viewsNum)
  const pending = claims.some((c) => c.status === "pending")

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const res = await submitUgcClaim({ platform, postUrl: url, views: viewsNum })
      if (res.ok) {
        setMsg({ tone: "ok", text: "Klaim terkirim. Tim Sloe meninjau dalam 1 sampai 2 hari kerja." })
        setUrl("")
        setViews("")
        router.refresh()
      } else {
        setMsg({ tone: "err", text: res.message })
      }
    } catch {
      setMsg({ tone: "err", text: "Klaim belum bisa dikirim sekarang. Coba lagi sebentar." })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="iq-card iq-card__pad" id="campaign">
      <h3 className="mb-2">Posting soal Sloe, dapat Premium gratis</h3>
      <p className="muted mb-4" style={csx("font-size:13px")}>
        Bikin video, foto, atau thread jujur soal pengalamanmu pakai Sloe di TikTok, Instagram, X, Threads, atau YouTube. Sebut
        atau tag Sloe (@sloe.my.id). Kalau views-nya tembus target, klaim hadiahnya di sini.
      </p>

      <ul className="iq-ugc__tiers">
        {UGC_TIERS.map((t) => (
          <li key={t.id} className={tier === t.id ? "is-hit" : undefined}>
            <b>{t.minViews.toLocaleString("id-ID")}+ views</b>
            <span>{t.reward}</span>
          </li>
        ))}
      </ul>
      <p className="muted mb-4" style={csx("font-size:12px")}>
        Naik tingkat? Klaim lagi dengan link yang sama atau postingan baru, kamu dapat selisihnya. Satu postingan hanya bisa
        diklaim sekali. Postingan harus publik dan masih tayang saat ditinjau.
      </p>

      {pending ? (
        <p className="iq-promo__msg is-ok">Klaimmu sedang ditinjau. Kamu bisa kirim klaim baru setelah ada hasilnya.</p>
      ) : (
        <form className="iq-ugc__form" onSubmit={submit}>
          <label className="iq-promo__label" htmlFor="ugc-platform">
            Platform
          </label>
          <select id="ugc-platform" className="iq-input" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            {UGC_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <label className="iq-promo__label" htmlFor="ugc-url">
            Link postingan
          </label>
          <input
            id="ugc-url"
            className="iq-input"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.tiktok.com/@kamu/video/..."
            maxLength={500}
            required
          />
          <label className="iq-promo__label" htmlFor="ugc-views">
            Jumlah views sekarang
          </label>
          <input
            id="ugc-views"
            className="iq-input"
            inputMode="numeric"
            value={views}
            onChange={(e) => setViews(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="Contoh: 2500"
            required
          />
          <p className="muted" style={csx("font-size:12px;margin:0")}>
            {tier ? `Kamu bisa klaim: ${tierLabel(tier)}` : `Minimal ${UGC_TIERS[0].minViews.toLocaleString("id-ID")} views untuk mulai klaim.`}
          </p>
          <button className="iq-btn iq-btn--primary iq-btn--sm" type="submit" disabled={busy || !tier || url.trim().length < 12}>
            {busy ? "Mengirim..." : "Kirim klaim"}
          </button>
        </form>
      )}

      {msg && (
        <p role="status" className={"iq-promo__msg " + (msg.tone === "ok" ? "is-ok" : "is-err")}>
          {msg.text}
        </p>
      )}

      {claims.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2" style={csx("font-size:14px")}>Klaim kamu</h4>
          <ul className="iq-ugc__claims">
            {claims.map((c) => (
              <li key={c.id}>
                <a href={c.post_url} target="_blank" rel="noopener noreferrer">
                  {UGC_PLATFORMS.find((p) => p.id === c.platform)?.label ?? c.platform}
                </a>
                <span>{tierLabel(c.status === "approved" ? c.granted_tier : c.claimed_tier)}</span>
                <span className={"iq-ugc__status is-" + c.status}>{STATUS[c.status]}</span>
                <small className="muted">
                  {fmtDate(c.created_at)}
                  {c.review_note ? ` · ${c.review_note}` : ""}
                </small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
