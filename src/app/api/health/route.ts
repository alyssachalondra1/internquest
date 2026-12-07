import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Lightweight health check for uptime monitors / keep-alive cron.
// GET /api/health -> { ok: true, service: "sloe", time }
// `commit` is the deployed git SHA, so a push can be confirmed live (Vercel
// sets VERCEL_GIT_COMMIT_SHA) instead of guessing from build artifacts.
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "sloe",
    time: new Date().toISOString(),
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  })
}
