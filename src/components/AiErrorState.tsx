"use client"

import { Icon } from "@/components/Icons"
import { MascotLottie } from "@/components/MascotLottie"
import { useT } from "@/lib/i18n/client"

/* On-brand, friendly error state so users never see raw technical errors.
   Shows a sighing sloth (Lottie), a short human message, and an optional retry. */
export function AiErrorState({
  message,
  onRetry,
  retryLabel = "Try again",
  compact = false,
}: {
  message?: string | null
  onRetry?: () => void
  retryLabel?: string
  compact?: boolean
}) {
  const t = useT()
  return (
    <div className={"iq-aierr" + (compact ? " iq-aierr--compact" : "")}>
      <MascotLottie
        src="/sloth-sigh.json"
        fallback="/mascot-sad.png"
        size={compact ? 54 : 78}
        delayMs={0}
      />
      <p className="iq-aierr__msg">
        {message || t("Oops, something went wrong on our side. Please try again in a moment.")}
      </p>
      {onRetry && (
        <button className="iq-btn iq-btn--primary iq-btn--sm" onClick={onRetry} type="button">
          <Icon name="ic-refresh" className="ic ic-16" /> {t(retryLabel)}
        </button>
      )}
    </div>
  )
}
