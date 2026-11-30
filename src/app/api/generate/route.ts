import { NextResponse } from "next/server"
import { generateWithRetry, friendlyAiError } from "@/lib/ai"
import { createClient } from "@/lib/supabase/server"
import { consumeAiCredit, quotaBlocked, readQuota } from "@/lib/quota"
import { logAiUsage } from "@/lib/usage"

export const runtime = "nodejs"

const LABELS: Record<string, string> = {
  motivation_letter: "a motivation letter",
  cover_letter: "a cover letter",
  tell_me_about_yourself: "an answer to 'Tell me about yourself'",
  why_should_we_hire_you: "an answer to 'Why should we hire you?'",
  why_this_company: "an answer to 'Why this company?'",
  your_strengths: "an answer about your strengths",
  your_weaknesses: "an answer about your weaknesses",
  career_goals: "an answer about your 5-year career goals",
  expected_salary: "an answer about expected salary",
  short_bio: "a short personal bio",
  professional_summary: "a professional summary",
  reason_for_applying: "an answer about your reason for applying",
  email_to_hr: "a professional email to HR",
  follow_up_email: "a polite follow-up email",
  thank_you_email: "a thank-you email after an interview",
  reference_request: "a message requesting a reference",
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const {
      answer_type = "motivation_letter",
      tone = "Professional",
      length = "Medium",
      company = "",
      role = "",
      context = "",
    } = body as Record<string, string>

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 })

    // Server-side AI quota gate (one action per successful generation).
    const quota = await readQuota(supabase, user.id)
    const blocked = quotaBlocked("ai", quota)
    if (blocked) return NextResponse.json({ ok: false, ...blocked }, { status: 402 })

    // Ambil CV, minat, dan portfolio user (bila ada) untuk personalisasi hasil.
    let cvText = ""
    let interests = ""
    let portfolioText = ""
    try {
      const { data: prof } = await supabase
        .from("profiles")
        .select("cv_text, interests")
        .eq("id", user.id)
        .single()
      if (prof?.cv_text) cvText = String(prof.cv_text).slice(0, 6000)
      if (prof?.interests) interests = String(prof.interests)
      // Portfolio diambil terpisah agar aman bila kolomnya belum ada.
      const { data: p2 } = await supabase
        .from("profiles")
        .select("portfolio_text")
        .eq("id", user.id)
        .single()
      if (p2?.portfolio_text) portfolioText = String(p2.portfolio_text).slice(0, 4000)
    } catch {
      // abaikan, tetap bisa generate tanpa CV
    }

    const label = LABELS[answer_type] || "a professional writing"
    const isEmail = /email|reference_request/.test(answer_type)
    const prompt =
      "Write " + label + " for an internship application.\n" +
      "Company: " + (company || "(unspecified)") + "\n" +
      "Role: " + (role || "(unspecified)") + "\n" +
      "Tone: " + tone + ". Length: " + length + ".\n" +
      (context
        ? /* The applicant's own instructions win over everything below. They are
             also the language signal: instructions in Indonesian mean the whole
             output is Indonesian unless they explicitly ask for another language. */
          "APPLICANT'S OWN INSTRUCTIONS (binding, follow them fully, they override the defaults below):\n" +
          context +
          "\n"
        : "") +
      (cvText
        ? "Base the content on the applicant's REAL CV below. Only use facts from it; do NOT invent experience.\nCV:\n" + cvText + "\n"
        : "") +
      (portfolioText
        ? "The applicant also has this portfolio. Use relevant projects from it when helpful.\nPORTFOLIO:\n" + portfolioText + "\n"
        : "") +
      (interests ? "Applicant interests/goals: " + interests + "\n" : "") +
      /* Language mirroring: the app is Indonesian-first, so an Indonesian
         request must never come back as English. */
      "LANGUAGE: Write in Indonesian (Bahasa Indonesia) when the applicant's instructions are in Indonesian, or when no language is stated. " +
      "Write in English only if the applicant asks for English, or the whole request is in English. " +
      "Never mix two languages in one document; keep the register natural and human, not stiff or machine-translated.\n" +
      "STRUCTURE (this is what HR expects, do not collapse it into one dense paragraph):\n" +
      (isEmail
        ? "- Start with a clear subject line on its own line, in the form \"Subjek: ...\" for Indonesian or \"Subject: ...\" for English.\n" +
          "- Then a polite greeting naming the recipient and the role.\n" +
          "- Then 1 to 2 short opening sentences saying what is being applied for and where it was seen.\n"
        : "- An opening paragraph that says what is being applied for and why this company.\n") +
      "- Then a short list of the applicant's 2 to 4 strongest, verifiable points (use \"- \" bullets), each one concrete and tied to the role.\n" +
      "- Then one short paragraph on fit and availability.\n" +
      "- Close professionally" +
      (isEmail ? ": a thank-you line, a sign-off, and the applicant's full name on its own line." : ": no signature block needed.") +
      "\n- Separate blocks with blank lines. Short paragraphs only, 1 to 3 sentences each. No wall of text.\n" +
      "STYLE RULES: Do not use the em dash or en dash character; use commas or full stops instead. Avoid overusing colons. " +
      "Do not use emojis. Output only the final text, ready to copy, with no commentary or notes."

    const ai = await generateWithRetry(prompt, { tier: quota.plan })
    const content = ai.text

    // Record token/cost, then consume one AI action only after success.
    await logAiUsage(supabase, user.id, "generate", ai)
    await consumeAiCredit(supabase, "ai")

    return NextResponse.json({ ok: true, content })
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: friendlyAiError(err) }, { status: 500 })
  }
}
