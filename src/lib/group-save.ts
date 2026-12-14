import type { SupabaseClient } from "@supabase/supabase-js"

/* Batas menyimpan lowongan GRUP ke tracker pribadi.
   Free: 10/hari, reset 00:00 WIB. Plus/Pro: tanpa batas selama langganan aktif.

   Gerbang sebenarnya ada di RPC `consume_group_save()` (auth.uid() + row lock,
   server-authoritative). Fungsi di sini hanya cermin untuk UI. Sebelum migrasi
   0012 dijalankan RPC belum ada, jadi fitur ini DORMAN (dianggap unlimited) —
   app tidak pernah error, hanya batasnya belum aktif. Pola sama dengan T12. */

export const FREE_DAILY_GROUP_SAVES = 10

export type GroupSaveQuota = {
  unlimited: boolean
  limit: number | null
  used: number | null
  left: number | null
}

const UNLIMITED: GroupSaveQuota = { unlimited: true, limit: null, used: null, left: null }

export async function readGroupSaveQuota(supabase: SupabaseClient): Promise<GroupSaveQuota> {
  const { data, error } = await supabase.rpc("group_save_quota")
  if (error || !data) return UNLIMITED
  const d = data as Record<string, unknown>
  return {
    unlimited: d.unlimited === true,
    limit: (d.limit as number | null) ?? null,
    used: (d.used as number | null) ?? null,
    left: (d.left as number | null) ?? null,
  }
}

export type SaveGate =
  | { ok: true; left: number | null; unlimited: boolean }
  | { ok: false; error: string; needUpgrade: true }

/* Debit satu simpan. Mengembalikan alasan (bukan throw) supaya Server Action bisa
   meneruskannya apa adanya — Next menutupi error yang dilempar dari action. */
export async function consumeGroupSave(supabase: SupabaseClient): Promise<SaveGate> {
  const { data, error } = await supabase.rpc("consume_group_save")
  if (error) {
    if (/GROUP_SAVE_LIMIT/.test(error.message)) {
      return {
        ok: false,
        needUpgrade: true,
        error:
          `You've saved today's ${FREE_DAILY_GROUP_SAVES} jobs from groups. ` +
          "It refills at midnight WIB, or move to a paid plan for unlimited saves.",
      }
    }
    // Migrasi belum dijalankan atau error tak terduga: jangan blokir pekerjaan user.
    return { ok: true, left: null, unlimited: true }
  }
  const d = (data ?? {}) as Record<string, unknown>
  return { ok: true, left: (d.left as number | null) ?? null, unlimited: d.unlimited === true }
}

export function groupSaveLabel(q: GroupSaveQuota): string {
  if (q.unlimited || q.left === null) return "Unlimited saves"
  return `${q.left}/${FREE_DAILY_GROUP_SAVES} saves left today`
}
