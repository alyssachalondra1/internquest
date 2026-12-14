"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { csx } from "@/lib/csx"
import { useT } from "@/lib/i18n/client"

export function DeleteAccountButton() {
  const t = useT()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function remove() {
    const yes = confirm(
      t("Delete your account? All your data (jobs, CV, progress, AI actions) is removed permanently and cannot be restored."),
    )
    if (!yes) return
    setErr(null)
    setBusy(true)
    try {
      const res = await fetch("/api/delete-account", { method: "POST" })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        router.push("/login")
        router.refresh()
      } else {
        setErr(json.error || t("Could not delete the account. Please try again."))
        setBusy(false)
      }
    } catch {
      setErr(t("Could not reach the server. Please try again."))
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        className="iq-btn iq-btn--ghost iq-btn--sm"
        onClick={remove}
        disabled={busy}
        style={csx("color:var(--red-text);border-color:var(--red-40)")}
      >
        {busy ? t("Deleting...") : t("Delete account and all data")}
      </button>
      {err && (
        <p className="mt-2" style={csx("color:var(--red-text);font-size:12px")}>
          {err}
        </p>
      )}
    </div>
  )
}
