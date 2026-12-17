"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"

/* Consent to founder check-ins and product update emails (profiles.email_updates).
   null = not asked yet, true = agreed, false = said no or turned it off. Who gets an
   email is decided only by this column, so a "no" here always wins. */

export async function getEmailUpdates(): Promise<boolean | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from("profiles").select("email_updates").eq("id", user.id).single()
  return ((data as { email_updates?: boolean | null } | null)?.email_updates ?? null) as boolean | null
}

export async function setEmailUpdates(agree: boolean): Promise<{ ok: boolean }> {
  if (typeof agree !== "boolean") return { ok: false }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false }
  const { error } = await supabase
    .from("profiles")
    .update({ email_updates: agree, email_updates_at: new Date().toISOString() })
    .eq("id", user.id)
  if (error) return { ok: false }
  revalidatePath("/dashboard")
  revalidatePath("/settings")
  return { ok: true }
}
