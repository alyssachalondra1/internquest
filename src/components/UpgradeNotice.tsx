"use client"

import Link from "next/link"
import { Icon } from "@/components/Icons"
import { PLAN_PERK } from "@/lib/plans"
import { useT } from "@/lib/i18n/client"

/* The one place "you hit a limit on Free" is explained: reason, what the paid
   plans cost, and the way out. Used by Groups and the profile portfolio gate,
   and by the AI quota state, so the wording and the price stay in one file.
   A client component (it reads the language); every caller is a client component. */
export function UpgradeNotice({ reason, className }: { reason: string; className?: string }) {
  const t = useT()
  return (
    <div className={"iq-upsell" + (className ? " " + className : "")} role="status">
      <span className="iq-upsell__ic">
        <Icon name="ic-lock" className="ic ic-16" />
      </span>
      <div className="iq-upsell__copy">
        <p className="iq-upsell__reason">{t(reason)}</p>
        <p className="iq-upsell__price">
          {t(PLAN_PERK.plus)} {t(PLAN_PERK.pro)}
        </p>
      </div>
      <Link className="iq-btn iq-btn--primary iq-btn--sm" href="/pricing">
        {t("See plans")}
      </Link>
    </div>
  )
}
