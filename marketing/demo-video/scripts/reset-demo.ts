/* Puts the demo account back to its sample data (scripts/demo-seed.sql).
   Needs SUPABASE_DB_URL: from this folder's .env, or else the Sloe repo's .env.local.
   The value is read, never printed. */
import "../capture/env"
import fs from "node:fs"
import path from "node:path"
import pg from "pg"

function dbUrl(): string | null {
  if (process.env.SUPABASE_DB_URL) return process.env.SUPABASE_DB_URL
  const repoEnv = path.join(import.meta.dirname, "..", "..", "..", ".env.local")
  if (!fs.existsSync(repoEnv)) return null
  const line = fs.readFileSync(repoEnv, "utf8").split(/\r?\n/).find((l) => l.startsWith("SUPABASE_DB_URL="))
  return line ? line.slice("SUPABASE_DB_URL=".length).trim().replace(/^["']|["']$/g, "") : null
}

export async function resetDemo(): Promise<void> {
  const url = dbUrl()
  if (!url) throw new Error("SUPABASE_DB_URL not set")
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } })
  await client.connect()
  try {
    await client.query(fs.readFileSync(path.join(import.meta.dirname, "demo-seed.sql"), "utf8"))
  } finally {
    await client.end()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  resetDemo()
    .then(() => console.log("Demo account reset to its sample data."))
    .catch((e) => {
      console.error("Reset failed: " + (e as Error).message)
      process.exit(1)
    })
}
