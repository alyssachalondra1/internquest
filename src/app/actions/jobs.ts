"use server"

import { createClient } from "@/lib/supabase/server"
import { consumeAiCredit, quotaBlocked, readQuota } from "@/lib/quota"
import { logAiUsage } from "@/lib/usage"
import { friendlyAiError } from "@/lib/ai"
import { findJobs, buildNotes, resultLimitFor, type CompanyType, type FoundJob } from "@/lib/jobfind"
import { createInternship } from "@/app/actions/internships"

/* AI Job Finder.
   One AI action pays for a search — but only when the search returns something:
   an empty result costs nothing, because charging for "nothing found" is how a
   metered feature loses trust. One more action pays per job written into the
   dashboard, the same currency the rest of the AI features use. */

export type JobSearchResult =
  | {
      ok: true
      jobs: FoundJob[]
      dropped: { dead: number; unreputable: number; malformed: number }
      limit: number
      plan: string
      spent: boolean
    }
  | { ok: false; error: string; needUpgrade?: boolean }

export async function searchJobs(input: {
  companyTypes: CompanyType[]
  level: string
  major: string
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
        major: input.major ?? "",
        field: input.field,
        placement: input.placement,
        limit,
      },
      quota.plan,
    )

    // An empty result is a real answer, not a billed one.
    const spent = res.jobs.length > 0
    if (spent) {
      await logAiUsage(supabase, user.id, "job_finder", {
        text: "",
        model: res.model,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      })
      await consumeAiCredit(supabase, "ai")
    }

    return { ok: true, jobs: res.jobs, dropped: res.dropped, limit, plan: quota.plan, spent }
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
        timing_note: `${job.level}${job.matchType === "jurusan" ? " · jurusan" : job.matchType === "relevan" ? " · relevan jurusan" : ""} · Job Finder`,
        // Notes carry the whole kit: what the ad asks for, the source link, and
        // the HR contact, so the AI writer and the HR email can use them as-is.
        notes: buildNotes(job),
      })
    } catch (err) {
      return { ok: added > 0, added, error: err instanceof Error ? err.message : "Could not add the job" }
    }

    await consumeAiCredit(supabase, "ai")
    added++
  }

  return { ok: true, added }
}
