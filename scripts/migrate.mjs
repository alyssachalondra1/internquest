#!/usr/bin/env node
/* Apply supabase/migrations/*.sql to the Supabase Postgres database, in order,
   once each. Applied files are recorded in public._sloe_migrations, so running
   this again only applies new files.

   Usage
     npm run db:status                     list applied and pending files
     npm run db:migrate                    apply every pending file
     npm run db:migrate -- --baseline 0012 first run only: mark 0001..0012 as
                                           already applied (they were pasted into
                                           the SQL editor by hand), then apply the rest
     npm run db:migrate -- --dry-run       show what would run, change nothing

   Connection: SUPABASE_DB_URL (Supabase dashboard → Project Settings → Database
   → Connection string → URI, "Session pooler", with the database password).
   Read from the environment or from .env.local. The value is never printed.

   Each file runs inside its own transaction: a file that fails is rolled back
   and stops the run, so the database is never left half-migrated. */

import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"
import pg from "pg"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DIR = path.join(ROOT, "supabase", "migrations")
const TABLE = "public._sloe_migrations"

function loadEnvLocal() {
  const file = path.join(ROOT, ".env.local")
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (!m || process.env[m[1]] !== undefined) continue
    process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "")
  }
}

function parseArgs(argv) {
  const args = { status: false, dryRun: false, baseline: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--status") args.status = true
    else if (a === "--dry-run") args.dryRun = true
    else if (a === "--baseline") args.baseline = argv[++i] ?? null
    else if (a.startsWith("--baseline=")) args.baseline = a.slice("--baseline=".length)
  }
  return args
}

const prefix = (name) => name.split("_")[0]

async function main() {
  loadEnvLocal()
  const args = parseArgs(process.argv.slice(2))
  const url = process.env.SUPABASE_DB_URL
  if (!url) {
    console.error("SUPABASE_DB_URL is not set. Add it to .env.local (never commit it) or to the CI secrets.")
    process.exit(1)
  }

  const files = fs
    .readdirSync(DIR)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()

  const client = new pg.Client({ connectionString: url, ssl: url.includes("sslmode=disable") ? false : { rejectUnauthorized: false } })
  await client.connect()
  try {
    await client.query(
      `create table if not exists ${TABLE} (name text primary key, applied_at timestamptz not null default now(), baseline boolean not null default false)`,
    )
    const { rows } = await client.query(`select name from ${TABLE}`)
    const applied = new Set(rows.map((r) => r.name))

    // Baseline only on a fresh tracking table, so passing it every time is harmless.
    if (args.baseline && applied.size === 0) {
      const marked = files.filter((f) => prefix(f) <= args.baseline)
      if (!args.dryRun) {
        for (const f of marked) {
          await client.query(`insert into ${TABLE} (name, baseline) values ($1, true) on conflict do nothing`, [f])
        }
      }
      for (const f of marked) applied.add(f)
      console.log(`baseline: ${marked.length} file(s) up to ${args.baseline} marked as already applied`)
    }

    const pending = files.filter((f) => !applied.has(f))
    if (args.status) {
      for (const f of files) console.log(`${applied.has(f) ? "applied" : "pending"}  ${f}`)
      return
    }
    if (pending.length === 0) {
      console.log("Nothing to apply. Database is up to date.")
      return
    }
    for (const f of pending) {
      if (args.dryRun) {
        console.log(`would apply ${f}`)
        continue
      }
      const sql = fs.readFileSync(path.join(DIR, f), "utf8")
      process.stdout.write(`applying ${f} ... `)
      try {
        await client.query("begin")
        await client.query(sql)
        await client.query(`insert into ${TABLE} (name) values ($1)`, [f])
        await client.query("commit")
        console.log("ok")
      } catch (err) {
        await client.query("rollback").catch(() => {})
        console.log("FAILED")
        console.error(`${f}: ${err.message}`)
        process.exitCode = 1
        return
      }
    }
  } finally {
    await client.end()
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
