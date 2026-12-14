"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Icon } from "@/components/Icons"
import { useT } from "@/lib/i18n/client"
import { submitCreatorClaim } from "@/app/actions/creator-rewards"
import { ACTIVE_MEMBER_RULE, CREATOR_TIERS, creatorTier, rupiah, type CreatorStatus } from "@/lib/creator-rewards"

/* Owner-only panel on a group page: progress toward the Group Creator Program tiers
   and the claim button. Paid by bank transfer or e-wallet after a manual review. */
export function CreatorRewardCard({ groupId, status }: { groupId: string; status: CreatorStatus }) {
  const t = useT()
  const router = useRouter()
  const [busy, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const next = creatorTier(status.next_tier)
  const claimable = creatorTier(status.claimable_tier)
  const pending = creatorTier(status.pending_tier)
  const capped = status.member_cap != null
  const pct = next ? Math.min(100, Math.round((status.active_members / next.minMembers) * 100)) : 100

  function claim() {
    if (!claimable) return
    setMsg(null)
    start(async () => {
      const res = await submitCreatorClaim(groupId, claimable.id)
      if (res.ok) {
        setMsg({
          ok: true,
          text: t("Claim sent for {amount}. We review it within 3 working days and email you to arrange the payment.", {
            amount: rupiah(res.amount),
          }),
        })
        router.refresh()
      } else setMsg({ ok: false, text: res.message })
    })
  }

  return (
    <div className="iq-card iq-card__pad mb-4 iq-creator" id="creator-program">
      <div className="iq-creator__head">
        <span className="iq-rec__ic"><Icon name="ic-trophy" className="ic ic-18" /></span>
        <div>
          <h3>{t("Group Creator Program")}</h3>
          <p className="muted">{t("Grow this group and get paid in rupiah. Tiers are totals per group, moving up pays the difference.")}</p>
        </div>
      </div>

      <ul className="iq-creator__tiers">
        {CREATOR_TIERS.map((tier, i) => (
          <li key={tier.id} className={i < status.paid_rank ? "is-paid" : status.active_members >= tier.minMembers ? "is-hit" : undefined}>
            <b>{t("{n} active members", { n: tier.minMembers })}</b>
            <span>{rupiah(tier.amountIdr)}</span>
          </li>
        ))}
      </ul>

      <div className="iq-creator__meter" aria-label={t("Progress to the next tier")}>
        <span style={{ width: pct + "%" }} />
      </div>
      <p className="iq-creator__now">
        {t("{active} active of {total} members", { active: status.active_members, total: status.total_members })}
        {next ? " · " + t("{left} more for {amount}", { left: next.minMembers - status.active_members, amount: rupiah(next.amountIdr) }) : ""}
        {status.paid_amount > 0 ? " · " + t("Received so far: {amount}", { amount: rupiah(status.paid_amount) }) : ""}
      </p>
      <p className="muted iq-creator__rule">{t(ACTIVE_MEMBER_RULE)}</p>

      {capped && (
        <div className="iq-creator__cap">
          <span>{t("Your Free plan caps this group at {n} members. Plus and Pro remove the cap.", { n: status.member_cap ?? 10 })}</span>
          <Link className="iq-btn iq-btn--primary iq-btn--sm" href="/pricing">{t("See plans")}</Link>
        </div>
      )}

      {pending ? (
        <p className="iq-promo__msg is-ok">{t("Your claim for {amount} is in review.", { amount: rupiah(pending.amountIdr - status.paid_amount) })}</p>
      ) : claimable ? (
        status.old_enough ? (
          <button className="iq-btn iq-btn--primary iq-btn--sm" onClick={claim} disabled={busy}>
            {busy ? t("Sending...") : t("Claim {amount}", { amount: rupiah(claimable.amountIdr - status.paid_amount) })}
          </button>
        ) : (
          <p className="muted">{t("A group can claim once it is at least 7 days old.")}</p>
        )
      ) : null}

      {msg && <p role="status" className={"iq-promo__msg " + (msg.ok ? "is-ok" : "is-err")}>{msg.text}</p>}
      <p className="muted iq-creator__fine">
        {t("Members must join on their own. Fake or bought accounts void the reward and may close the group.")}{" "}
        <Link href="/terms">{t("Terms")}</Link>
      </p>
    </div>
  )
}
