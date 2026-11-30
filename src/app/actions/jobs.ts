"use server"

import { createClient } from "@/lib/supabase/server"
import { consumeAiCredit, quotaBlocked, readQuota } from "@/lib/quota"
import { logAiUsage } from "@/lib/usage"
import { friendlyAiError } from "@/lib/ai"
import { findJobs, resultLimitFor, type CompanyType, type FoundJob } from "@/lib/jobfind"
import { createInternship } from "@/app/actions/internships"

/* AI Job Finder.
   One AI action pays for a search (the web lookup is a real, billed model call),
   and one more pays per job that is actually written into the dashboard — the
   same currency the rest of the AI features use, so Free spends its 3 a day and
   Plus/Pro spend their monthly gems. */

export type JobSearchResult =
  | { ok: true; jobs: FoundJob[]; skipped: number; limit: number; plan: string }
  | { ok: false; error: string; needUpgrade?: boolean }

export async function searchJobs(input: {
  companyTypes: CompanyType[]
  level: string
  field: string
  placement: string
  limit: number
}): Promise<JobSearchResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "Not signed in" }

  const quota = await readQuota(supabase, user.id)
  const blocked = quotaBlocked("ai", quota)
  if (blocked) return { ok: false, error: blocked.error, needUpgrade: true }

  const limit = resultLimitFor(quota.plan, input.limit)

  try {
    const res = await findJobs(
      {
        companyTypes: input.companyTypes,
        level: input.level,
        field: input.field,
        placement: input.placement,
        limit,
      },
      quota.plan,
    )
    await logAiUsage(supabase, user.id, "job_finder", {
      text: "",
      model: res.model,
      promptTokens: res.promptTokens,
      completionTokens: res.completionTokens,
    })
    await consumeAiCredit(supabase, "ai")
    return { ok: true, jobs: res.jobs, skipped: res.skipped, limit, plan: quota.plan }
  } catch (err) {
    return { ok: false, error: friendlyAiError(err) }
  }
}

export type ImportResult = { ok: boolean; added: number; error?: string; needUpgrade?: boolean }

/** Writes the chosen findings into the dashboard, one AI action per job. */
export async function importFoundJobs(jobs: FoundJob[]): Promise<ImportResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, added: 0, error: "Not signed in" }

  let added = 0
  for (const job of jobs.slice(0, 20)) {
    const quota = await readQuota(supabase, user.id)
    const blocked = quotaBlocked("ai", quota)
    if (blocked) {
      return added > 0
        ? { ok: true, added, error: blocked.error, needUpgrade: true }
        : { ok: false, added: 0, error: blocked.error, needUpgrade: true }
    }

    try {
      await createInternship({
        company_name: job.company,
        role: job.role,
        location: job.location,
        source_url: job.url,
        timing_note: `${job.level} · found by Job Finder`,
        notes: `Found by the Sloe Job Finder (${job.companyType}). Source: ${job.source}. Confirm the opening is still active before applying.`,
      })
    } catch (err) {
      return { ok: added > 0, added, error: err instanceof Error ? err.message : "Could not add the job" }
    }

    await consumeAiCredit(supabase, "ai")
    added++
  }

  return { ok: true, added }
}
