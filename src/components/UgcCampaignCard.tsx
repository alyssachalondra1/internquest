"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { submitUgcClaim } from "@/app/actions/ugc"
import { tierForViews, tierLabel, UGC_PLATFORMS, UGC_TIERS } from "@/lib/ugc"
import { fmtDate } from "@/lib/plans"
import { csx } from "@/lib/csx"
import { useT } from "@/lib/i18n/client"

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
  pending: "In review",
  approved: "Approved",
  rejected: "Rejected",
}

/* Kartu kampanye UGC di Profile: aturan singkat, tingkat hadiah, form klaim,
   dan riwayat klaim milik pengguna. Hadiah diberikan setelah tim meninjau. */
export function UgcCampaignCard({ claims }: { claims: UgcClaimRow[] }) {
  const t = useT()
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
        setMsg({ tone: "ok", text: t("Claim sent. The Sloe team reviews it within 1 to 2 working days.") })
        setUrl("")
        setViews("")
        router.refresh()
      } else {
        setMsg({ tone: "err", text: res.message })
      }
    } catch {
      setMsg({ tone: "err", text: t("The claim cannot be sent right now. Try again in a moment.") })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="iq-card iq-card__pad" id="campaign">
      <h3 className="mb-2">{t("Post about Sloe, get Premium free")}</h3>
      <p className="muted mb-4" style={csx("font-size:13px")}>
        {t("Make an honest video, photo or thread about using Sloe on TikTok, Instagram, X, Threads or YouTube. Mention or tag Sloe (@sloe.my.id). When your views pass a target, claim the reward here.")}
      </p>

      <ul className="iq-ugc__tiers">
        {UGC_TIERS.map((u) => (
          <li key={u.id} className={tier === u.id ? "is-hit" : undefined}>
            <b>{t("{n}+ views", { n: u.minViews.toLocaleString("en-US") })}</b>
            <span>{t(u.reward)}</span>
          </li>
        ))}
      </ul>
      <p className="muted mb-4" style={csx("font-size:12px")}>
        {t("Reached the next tier? Claim again with a new post and you get the extra days. Each post can be claimed once. The post must be public and still live when we review it.")}
      </p>

      {pending ? (
        <p className="iq-promo__msg is-ok">{t("Your claim is in review. You can send a new one once it has a result.")}</p>
      ) : (
        <form className="iq-ugc__form" onSubmit={submit}>
          <label className="iq-promo__label" htmlFor="ugc-platform">
            {t("Platform")}
          </label>
          <select id="ugc-platform" className="iq-input" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            {UGC_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <label className="iq-promo__label" htmlFor="ugc-url">
            {t("Post link")}
          </label>
          <input
            id="ugc-url"
            className="iq-input"
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t("https://www.tiktok.com/@you/video/...")}
            maxLength={500}
            required
          />
          <label className="iq-promo__label" htmlFor="ugc-views">
            {t("Views right now")}
          </label>
          <input
            id="ugc-views"
            className="iq-input"
            inputMode="numeric"
            value={views}
            onChange={(e) => setViews(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="e.g. 2500"
            required
          />
          <p className="muted" style={csx("font-size:12px;margin:0")}>
            {tier ? `You can claim: ${tierLabel(tier)}` : `You need at least ${UGC_TIERS[0].minViews.toLocaleString("en-US")} views to claim.`}
          </p>
          <button className="iq-btn iq-btn--primary iq-btn--sm" type="submit" disabled={busy || !tier || url.trim().length < 12}>
            {busy ? t("Sending...") : t("Send claim")}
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
          <h4 className="mb-2" style={csx("font-size:14px")}>{t("Your claims")}</h4>
          <ul className="iq-ugc__claims">
            {claims.map((c) => (
              <li key={c.id}>
                <a href={c.post_url} target="_blank" rel="noopener noreferrer">
                  {UGC_PLATFORMS.find((p) => p.id === c.platform)?.label ?? c.platform}
                </a>
                <span>{tierLabel(c.status === "approved" ? c.granted_tier : c.claimed_tier)}</span>
                <span className={"iq-ugc__status is-" + c.status}>{t(STATUS[c.status])}</span>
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
