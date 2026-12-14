import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getAuthUser } from "@/lib/supabase/user"
import { readGroupSaveQuota } from "@/lib/group-save"
import { GroupDetailClient } from "@/components/GroupDetailClient"

export const dynamic = "force-dynamic"

export default async function GroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect("/login")

  const { data: group } = await supabase
    .from("study_groups")
    .select("id, name, join_code, owner_id, created_at")
    .eq("id", id)
    .maybeSingle()
  if (!group) notFound()

  const { data: members } = await supabase.rpc("group_members_view", { p_group: id })

  // Hanya lowongan yang masih hidup. `is_active` + `expires_at` datang bersama migrasi
  // 0012; sebelum itu kueri ini gagal, jadi jatuh ke bentuk lama supaya halaman tetap
  // tampil (bukan 500) sampai migrasi dijalankan.
  const live = await supabase
    .from("group_internships")
    .select("*")
    .eq("group_id", id)
    .eq("is_active", true)
    .or("expires_at.is.null,expires_at.gt." + new Date().toISOString())
    .order("created_at", { ascending: false })

  const internships = live.error
    ? (
        await supabase
          .from("group_internships")
          .select("*")
          .eq("group_id", id)
          .order("created_at", { ascending: false })
      ).data
    : live.data

  // Sisa kuota simpan harian (dorman/unlimited sebelum migrasi 0012).
  const saveQuota = await readGroupSaveQuota(supabase)

  return (
    <GroupDetailClient
      group={group}
      members={members || []}
      internships={internships || []}
      currentUserId={user.id}
      saveQuota={saveQuota}
    />
  )
}
