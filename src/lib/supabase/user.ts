import { cache } from "react"
import { createClient } from "@/lib/supabase/server"

/* Pengguna yang sedang login, divalidasi ke server Supabase lewat getUser()
   (bukan getSession, AGENTS.md §3.2). Dibungkus React cache() supaya layout
   dan halaman dalam satu request hanya memanggil auth sekali, bukan dua sampai
   tiga kali. Cache ini hidup per request, tidak dibagi antarpengguna. */
export const getAuthUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})
