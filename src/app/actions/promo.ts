"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"

export type PromoResult = { ok: true; plan: string; until: string } | { ok: false; message: string }

const MESSAGES: Record<string, string> = {
  not_logged_in: "Masuk dulu ke akunmu, lalu masukkan kodenya lagi.",
  invalid: "Kode tidak dikenal atau sudah tidak berlaku.",
  used_up: "Kuota kode ini sudah habis dipakai.",
  already_redeemed: "Akunmu sudah pernah memakai kode promo. Satu akun hanya bisa memakai satu kode.",
  already_paid: "Paket berbayarmu masih aktif. Pakai kodenya setelah masa paketmu berakhir.",
  no_profile: "Profil belum siap. Muat ulang halaman lalu coba lagi.",
}

/* Redeems a promo code for the signed-in account. The code is trimmed and
   upper-cased here; all checks (validity, quota, one code per account, no
   override of a running paid plan) live in the redeem_promo_code RPC, which
   reads the user from auth.uid(). */
export async function redeemPromoCode(rawCode: string): Promise<PromoResult> {
  const code = String(rawCode ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 32)
  if (code.length < 3) return { ok: false, message: "Masukkan kode promo yang lengkap." }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: MESSAGES.not_logged_in }

  const { data, error } = await supabase.rpc("redeem_promo_code", { p_code: code })
  if (error) return { ok: false, message: "Kode promo belum bisa dipakai sekarang. Coba lagi sebentar." }

  const res = (data ?? {}) as { ok?: boolean; error?: string; plan?: string; until?: string }
  if (!res.ok) return { ok: false, message: MESSAGES[res.error ?? ""] ?? MESSAGES.invalid }

  revalidatePath("/pricing")
  revalidatePath("/profile")
  revalidatePath("/dashboard")
  return { ok: true, plan: res.plan ?? "plus", until: res.until ?? "" }
}
