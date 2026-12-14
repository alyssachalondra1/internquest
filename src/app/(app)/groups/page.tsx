import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getAuthUser } from "@/lib/supabase/user"
import { GroupsClient } from "@/components/GroupsClient"
import type { GroupLimits } from "@/lib/creator-rewards"

export const dynamic = "force-dynamic"

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ join?: string }> }) {
  // Link undangan grup: /groups?join=KODE. Kalau belum login, kembali ke sini setelah daftar.
  const sp = await searchParams
  const joinCode = String(sp?.join ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect(joinCode ? "/login?mode=signup&next=" + encodeURIComponent("/groups?join=" + joinCode) : "/login")
  // my_group_limits arrives with migration 0015. Before it runs the call fails and the
  // page simply shows no limits line.
  const [{ data: groups }, limitsRes] = await Promise.all([supabase.rpc("my_groups"), supabase.rpc("my_group_limits")])
  const limits = limitsRes.error ? null : ((limitsRes.data as GroupLimits | null) ?? null)
  return <GroupsClient groups={groups || []} currentUserId={user.id} initialJoinCode={joinCode} limits={limits} />
}
