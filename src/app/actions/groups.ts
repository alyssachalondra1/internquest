"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { consumeGroupSave } from "@/lib/group-save"
import { normalizeMajors } from "@/lib/group-tags"
import { createInternship } from "./internships"
import { getT } from "@/lib/i18n/server"
import type { T } from "@/lib/i18n/core"

export type NewGroupInternship = {
  company_name: string
  role?: string | null
  location?: string | null
  source_url?: string | null
  open_date?: string | null
  deadline?: string | null
  start_date?: string | null
  duration_months?: number | null
  notes?: string | null
  /* Migrasi 0012. major_tags kosong/absen -> ["Semua Jurusan"]. */
  major_tags?: string[] | null
  company_type?: string | null
}

async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")
  return { supabase, user }
}

export type GroupResult =
  | { ok: true; id: string }
  | { ok: false; error: string; needsUpgrade?: boolean }

/* Business rejections (plan limits) are RETURNED, never thrown: Next replaces any
   error thrown out of a Server Action with a generic "Server Components render"
   message in production, so a thrown limit is indistinguishable from a crash.
   SQL raises GROUP_CREATE_LIMIT / GROUP_JOIN_LIMIT with the plan's allowance, and
   GROUP_MEMBER_LIMIT when the group is full on its owner's Free plan (0015). */
function planLimit(message: string, t: T): { error: string; needsUpgrade?: boolean } | null {
  const full = message.match(/GROUP_MEMBER_LIMIT: this group allows (\d+) members/)
  if (full) {
    return {
      error: t("This group is full. Its owner is on Free, which allows {n} members per group. Ask the owner to upgrade, or join another group.", { n: full[1] }),
    }
  }
  const hit = message.match(/GROUP_(CREATE|JOIN)_LIMIT: your plan allows (?:joining )?(\d+) groups/)
  if (!hit) return null
  return {
    error:
      hit[1] === "CREATE"
        ? t("Your plan lets you create {n} groups and you have used all of them. Move to a paid plan for more.", { n: hit[2] })
        : t("Your plan lets you join {n} groups and you have used all of them. Leave one, or move to a paid plan for more.", { n: hit[2] }),
    needsUpgrade: true,
  }
}

export async function createGroup(name: string): Promise<GroupResult> {
  const { supabase } = await requireUser()
  const t = await getT()
  const clean = name.trim().slice(0, 80)
  if (!clean) return { ok: false, error: t("Give the group a name first.") }
  const { data, error } = await supabase.rpc("create_group", { p_name: clean })
  if (error) return { ok: false, ...(planLimit(error.message, t) ?? { error: t("The group was not created. Please try again.") }) }
  const row = Array.isArray(data) ? data[0] : data
  if (!row?.id) return { ok: false, error: t("The group was not created. Please try again.") }
  revalidatePath("/groups")
  return { ok: true, id: row.id as string }
}

export async function joinGroup(code: string): Promise<GroupResult> {
  const { supabase } = await requireUser()
  const t = await getT()
  const clean = code.trim().toUpperCase().slice(0, 16)
  if (!clean) return { ok: false, error: t("Enter the code you were given.") }
  const { data, error } = await supabase.rpc("join_group_by_code", { p_code: clean })
  if (error) {
    if (/not found/i.test(error.message)) return { ok: false, error: t("No group found for that code.") }
    return { ok: false, ...(planLimit(error.message, t) ?? { error: t("Could not join the group. Please try again.") }) }
  }
  revalidatePath("/groups")
  return { ok: true, id: data as string }
}

export async function leaveGroup(groupId: string) {
  const { supabase, user } = await requireUser()
  await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", user.id)
  revalidatePath("/groups")
  redirect("/groups")
}

export async function deleteGroup(groupId: string) {
  const { supabase, user } = await requireUser()
  await supabase.from("study_groups").delete().eq("id", groupId).eq("owner_id", user.id)
  revalidatePath("/groups")
  redirect("/groups")
}

export async function removeMember(groupId: string, memberId: string) {
  const { supabase } = await requireUser()
  await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", memberId)
  revalidatePath("/groups/" + groupId)
}

export async function addGroupInternship(groupId: string, data: NewGroupInternship) {
  const { supabase, user } = await requireUser()
  const insert: Record<string, unknown> = {
    ...data,
    major_tags: normalizeMajors(data.major_tags),
    company_type: (data.company_type ?? "").trim() || null,
    group_id: groupId,
    added_by: user.id,
  }
  let res = await supabase.from("group_internships").insert(insert)
  /* Kolom tag datang bersama migrasi 0012. Kalau DB belum dimigrasi, buang kolomnya
     lalu coba lagi supaya menambah lowongan tetap jalan (pola OPTIONAL_COLUMNS). */
  if (res.error && /major_tags|company_type/.test(res.error.message)) {
    delete insert.major_tags
    delete insert.company_type
    res = await supabase.from("group_internships").insert(insert)
  }
  if (res.error) throw new Error(res.error.message)
  revalidatePath("/groups/" + groupId)
}

export async function deleteGroupInternship(groupId: string, id: string) {
  const { supabase } = await requireUser()
  await supabase.from("group_internships").delete().eq("id", id)
  revalidatePath("/groups/" + groupId)
}

export type PickInternship = {
  id: string
  company_name: string
  role: string | null
  location: string | null
  source_url: string | null
  open_date: string | null
  deadline: string | null
  start_date: string | null
  duration_months: number | null
  notes: string | null
}

// Returns the caller's own private internships so they can copy one into a group.
// Only the internship details are exposed; CV, portfolio, AI output and checklists are never included.
export async function listMyInternships(): Promise<PickInternship[]> {
  const { supabase, user } = await requireUser()
  const { data } = await supabase
    .from("internships")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
  return (data || []).map((r: any) => ({
    id: r.id,
    company_name: r.company_name,
    role: r.role ?? null,
    location: r.location ?? null,
    source_url: r.source_url ?? null,
    open_date: r.open_date ?? null,
    deadline: r.deadline ?? null,
    start_date: r.start_date ?? null,
    duration_months: r.duration_months ?? null,
    notes: r.notes ?? null,
  }))
}

export type SaveToMineResult =
  | { ok: true; left: number | null; unlimited: boolean }
  | { ok: false; error: string; needUpgrade?: boolean }

/* Menyalin lowongan grup ke tracker pribadi.
   Dibatasi kuota harian (Free 10/hari, reset 00:00 WIB; Plus/Pro tanpa batas) lewat
   RPC atomik `consume_group_save`. Menambah lowongan MANUAL lewat createInternship
   tidak dibatasi — hanya jalur grup ini, supaya stok lowongan grup resmi tidak jadi
   sumber gratis tanpa batas. */
export async function saveGroupInternshipToMine(gi: PickInternship): Promise<SaveToMineResult> {
  const { supabase } = await requireUser()

  const gate = await consumeGroupSave(supabase)
  if (!gate.ok) return gate

  try {
    await createInternship({
      company_name: gi.company_name,
      role: gi.role || "",
      location: gi.location || "",
      source_url: gi.source_url || null,
      open_date: gi.open_date || null,
      deadline: gi.deadline || null,
      start_date: gi.start_date || null,
      duration_months: gi.duration_months ?? null,
      notes: gi.notes || "",
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not save the job" }
  }

  revalidatePath("/internships")
  revalidatePath("/groups/" + gi.id)
  return { ok: true, left: gate.left, unlimited: gate.unlimited }
}
