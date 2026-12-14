"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Icon } from "@/components/Icons"
import { deleteInternship } from "@/app/actions/internships"
import { csx } from "@/lib/csx"
import { useT } from "@/lib/i18n/client"

export function DeleteInternshipButton({ id, name }: { id: string; name: string }) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()

  function remove() {
    if (!confirm('Delete "' + name + '"? This action cannot be undone.')) return
    start(async () => {
      await deleteInternship(id)
      router.push("/internships")
      router.refresh()
    })
  }

  return (
    <button className="iq-btn iq-btn--ghost iq-btn--sm" style={csx("color:var(--red-text)")} onClick={remove} disabled={pending}>
      <Icon name="ic-logout" className="ic ic-16" /> {pending ? t("Deleting…") : t("Delete job")}
    </button>
  )
}
