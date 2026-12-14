"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { HeroMascot } from "@/components/HeroMascot"
import { Icon } from "@/components/Icons"
import { createClient } from "@/lib/supabase/client"
import { saveGeneration } from "@/app/actions/ai"
import { AiErrorState } from "@/components/AiErrorState"
import { UpgradeNotice } from "@/components/UpgradeNotice"
import { csx } from "@/lib/csx"
import { LoadingTips } from "@/components/LoadingTips"
import { useT } from "@/lib/i18n/client"

const TYPES: Array<{ value: string; label: string }> = [
  { value: "motivation_letter", label: "Motivation Letter" },
  { value: "cover_letter", label: "Cover Letter" },
  { value: "tell_me_about_yourself", label: "Tell Me About Yourself" },
  { value: "why_should_we_hire_you", label: "Why Should We Hire You" },
  { value: "why_this_company", label: "Why This Company" },
  { value: "your_strengths", label: "Your Strengths" },
  { value: "your_weaknesses", label: "Your Weaknesses" },
  { value: "career_goals", label: "Career Goals (5 years)" },
  { value: "expected_salary", label: "Expected Salary" },
  { value: "short_bio", label: "Short Bio" },
  { value: "professional_summary", label: "Professional Summary" },
  { value: "reason_for_applying", label: "Reason for Applying" },
  { value: "email_to_hr", label: "Email to HR" },
  { value: "follow_up_email", label: "Follow-up Email" },
  { value: "thank_you_email", label: "Thank You Email" },
  { value: "reference_request", label: "Reference Request" },
]

function AiInner() {
  const t = useT()
  const params = useSearchParams()
  const router = useRouter()
  const internshipId = params.get("internship")
  const [type, setType] = useState(params.get("type") || "motivation_letter")
  const [tone, setTone] = useState("Professional")
  const [length, setLength] = useState("Medium")
  const [company, setCompany] = useState("")
  const [role, setRole] = useState("")
  const [context, setContext] = useState("")
  const [output, setOutput] = useState("")
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [formErr, setFormErr] = useState<string | null>(null)
  const [genError, setGenError] = useState<string | null>(null)
  const [genUpsell, setGenUpsell] = useState(false)
  const [picked, setPicked] = useState(params.get("internship") || "")
  const [internships, setInternships] = useState<Array<{ id: string; company_name: string; role: string | null }>>([])

  useEffect(() => {
    if (!internshipId) return
    const supabase = createClient()
    supabase
      .from("internships")
      .select("company_name, role")
      .eq("id", internshipId)
      .single()
      .then(({ data }) => {
        if (data) { setCompany(data.company_name || ""); setRole(data.role || "") }
      })
  }, [internshipId])

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from("internships")
      .select("id, company_name, role")
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setInternships(data as any) })
  }, [])

  async function generate() {
    if (!company.trim() || !role.trim()) {
      setFormErr(t("Please fill in both Company and Role first so the result stays relevant."))
      return
    }
    setFormErr(null)
    setGenError(null)
    setGenUpsell(false)
    setLoading(true)
    setSaved(false)
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer_type: type, tone, length, company, role, context }),
      })
      const json = await res.json()
      if (json.ok) {
        setOutput(json.content)
        router.refresh() // refresh the AI actions balance shown in the top bar
      } else {
        setGenError(json.error || t("We couldn't generate that just now. Please try again in a moment."))
        setGenUpsell(Boolean(json.needUpgrade))
      }
    } catch {
      setGenError(t("We couldn't reach the AI service. Please check your connection and try again."))
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    try {
      await saveGeneration({ internship_id: internshipId, answer_type: type, tone, length, content: output })
      setSaved(true)
    } catch {
      setSaved(false)
      setGenError(t("We couldn't save this generation. Please try again."))
    }
  }

  return (
    <section className="iq-screen is-active">
      <div className="iq-grid iq-grid--dash">
        <div className="iq-card iq-card__pad">
          <div className="row mb-6"><HeroMascot src="/mascot-ai.png" size={62} /><h2 style={csx("font-size:20px")}>{t("Generate with AI")}</h2></div>
          {internships.length > 0 && (
            <div className="iq-form-row">
              <label>{t("Prefill from a saved job")}</label>
              <select
                className="iq-select"
                value={picked}
                onChange={(e) => {
                  setPicked(e.target.value)
                  const it = internships.find((x) => x.id === e.target.value)
                  if (it) { setCompany(it.company_name || ""); setRole(it.role || ""); setFormErr(null) }
                }}
              >
                <option value="">{t("Choose a saved job…")}</option>
                {internships.map((it) => (
                  <option key={it.id} value={it.id}>{it.company_name}{it.role ? " · " + it.role : ""}</option>
                ))}
              </select>
            </div>
          )}
          <div className="iq-grid iq-grid--2 mb-4">
            <div className="iq-form-row"><label>{t("Company")}</label><input className="iq-input" value={company} onChange={(e) => setCompany(e.target.value)} placeholder={t("Company name")} /></div>
            <div className="iq-form-row"><label>{t("Role")}</label><input className="iq-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder={t("Role")} /></div>
          </div>
          <div className="iq-grid iq-grid--3 mb-4">
            <div className="iq-form-row"><label>{t("Type")}</label><select className="iq-select" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}</select></div>
            <div className="iq-form-row"><label>{t("Tone")}</label><select className="iq-select" value={tone} onChange={(e) => setTone(e.target.value)}><option>{t("Professional")}</option><option>{t("Friendly")}</option><option>{t("Confident")}</option></select></div>
            <div className="iq-form-row"><label>{t("Length")}</label><select className="iq-select" value={length} onChange={(e) => setLength(e.target.value)}><option>{t("Medium")}</option><option>{t("Short")}</option><option>{t("Long")}</option></select></div>
          </div>
          <div className="iq-form-row mb-4">
            <label>{t("Additional info (optional)")}</label>
            <textarea
              className="iq-textarea"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder={t("For example: highlight my organization and data project experience; mention my interest in sustainability…")}
            />
          </div>
          {formErr && <p style={csx("color:var(--red-text);font-size:13px;margin-bottom:10px")}>{formErr}</p>}
          <button className="iq-btn iq-btn--primary iq-btn--block mb-6" onClick={generate} disabled={loading}>
            <Icon name="ic-ai" className="ic ic-18" /> {loading ? "Generating…" : t("Generate · 1 action")}
          </button>
          <LoadingTips active={loading} compact />
          <div className="iq-card iq-card__pad" style={csx("background:var(--surface-2);border-style:dashed;overflow-wrap:anywhere;word-break:break-word")}>
            {genError ? (
              genUpsell ? (
                <UpgradeNotice reason={genError} />
              ) : (
                <AiErrorState message={genError} onRetry={generate} />
              )
            ) : output ? (
              <p style={csx("line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word")} className="iq-justify">{output}</p>
            ) : (
              <p className="muted">{t("Your AI result will appear here. Pick a type and click Generate.")}</p>
            )}
            {output && !genError && (
              <div className="row wrap mt-6" style={csx("gap:8px")}>
                <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={() => navigator.clipboard.writeText(output)}><Icon name="ic-copy" className="ic ic-16" /> {t("Copy")}</button>
                <button className="iq-btn iq-btn--ghost iq-btn--sm" onClick={generate}><Icon name="ic-refresh" className="ic ic-16" /> {t("Regenerate")}</button>
                <button className="iq-btn iq-btn--green iq-btn--sm" onClick={save}><Icon name="ic-save" className="ic ic-16" /> {saved ? t("Saved") : t("Save")}</button>
              </div>
            )}
          </div>
        </div>
        <div className="stack-6">
          <div className="iq-card iq-card__pad">
            <div className="row mb-4"><Icon name="ic-doc" className="ic ic-22" style={csx("color:var(--pink-text)")} /><h3>{t("Personalization")}</h3></div>
            <p className="muted iq-justify">{t("AI results are automatically tailored to the")} <b>{t("CV")}</b> {t("you upload on the")} <b>{t("Profile")}</b> {t("page. Add “Additional info” on the left for a result that fits exactly what you want.")}</p>
          </div>
          <div className="iq-card iq-card__pad">
            <div className="row mb-4"><Icon name="ic-target" className="ic ic-22" style={csx("color:var(--green-text)")} /><h3>{t("Tips")}</h3></div>
            <p className="muted iq-justify">{t("Open a saved job and click the AI helper button so Company and Role are filled in here automatically.")}</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function AiPage() {
  const t = useT()
  return (
    <Suspense fallback={<div className="iq-card iq-card__pad">{t("Loading…")}</div>}>
      <AiInner />
    </Suspense>
  )
}
