import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { GroupsClient } from "@/components/GroupsClient"

export const dynamic = "force-dynamic"

export default async function GroupsPage({ searchParams }: { searchParams: Promise<{ join?: string }> }) {
  // Link undangan grup: /groups?join=KODE. Kalau belum login, kembali ke sini setelah daftar.
  const sp = await searchParams
  const joinCode = String(sp?.join ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(joinCode ? "/login?mode=signup&next=" + encodeURIComponent("/groups?join=" + joinCode) : "/login")
  const { data: groups } = await supabase.rpc("my_groups")
  return <GroupsClient groups={groups || []} currentUserId={user.id} initialJoinCode={joinCode} />
}
