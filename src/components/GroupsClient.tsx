"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Icon } from "@/components/Icons"
import { csx } from "@/lib/csx"
import { UpgradeNotice } from "@/components/UpgradeNotice"
import { createGroup, joinGroup } from "@/app/actions/groups"
import type { GroupLimits } from "@/lib/creator-rewards"
import { useT } from "@/lib/i18n/client"

type G = {
  id: string
  name: string
  join_code: string
  owner_id: string
  member_count: number
  internship_count: number
}

export function GroupsClient({
  groups,
  currentUserId,
  initialJoinCode = "",
  limits = null,
}: {
  groups: G[]
  currentUserId: string
  initialJoinCode?: string
  limits?: GroupLimits | null
}) {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [mode, setMode] = useState<"none" | "create" | "join">(initialJoinCode ? "join" : "none")
  const [name, setName] = useState("")
  const [code, setCode] = useState(initialJoinCode)
  const [err, setErr] = useState<string | null>(null)
  const [upsell, setUpsell] = useState<string | null>(null)

  function handle(res: Awaited<ReturnType<typeof createGroup>>, verb: string, onOk: () => void) {
    if (res.ok) {
      setUpsell(null)
      onOk()
      router.push("/groups/" + res.id)
      return
    }
    setErr(res.error || (verb === "create" ? t("Could not create the group") : t("Could not join the group")))
    setUpsell(res.needsUpgrade ? res.error : null)
  }

  function doCreate() {
    setErr(null)
    setUpsell(null)
    const v = name.trim()
    if (!v) return
    start(async () => {
      handle(await createGroup(v), "create", () => {
        setName("")
        setMode("none")
      })
    })
  }

  function doJoin() {
    setErr(null)
    setUpsell(null)
    const v = code.trim()
    if (!v) return
    start(async () => {
      handle(await joinGroup(v), "join", () => {
        setCode("")
        setMode("none")
      })
    })
  }

  return (
    <section className="iq-screen is-active">
      <div className="iq-card iq-card__pad mb-4">
        <div className="row">
          <span className="iq-rec__ic"><Icon name="ic-users" className="ic ic-20" /></span>
          <div>
            <h3 style={csx("margin:0")}>{t("Groups")}</h3>
            <p className="muted iq-justify" style={csx("margin:2px 0 0;font-size:13px")}>
              {t("Share a collection of jobs with friends who share the same interest using a join code. Only the shared job list is visible to members. Your CV, portfolio, and AI results always stay private.")}
            </p>
          </div>
        </div>
        <div className="row mt-4" style={csx("gap:8px")}>
          <button
            className={"iq-btn iq-btn--sm " + (mode === "create" ? "iq-btn--primary" : "iq-btn--ghost")}
            onClick={() => setMode(mode === "create" ? "none" : "create")}
          >
            <Icon name="ic-plus" className="ic ic-16" /> {t("Create group")}
          </button>
          <button
            className={"iq-btn iq-btn--sm " + (mode === "join" ? "iq-btn--primary" : "iq-btn--ghost")}
            onClick={() => setMode(mode === "join" ? "none" : "join")}
          >
            <Icon name="ic-arrow-right" className="ic ic-16" /> {t("Join with code")}
          </button>
        </div>
        {mode === "create" && (
          <div className="row mt-4" style={csx("gap:8px")}>
            <input
              className="iq-input"
              autoFocus
              value={name}
              placeholder={t("Group name, e.g. Finance Interns 2026")}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doCreate()}
            />
            <button className="iq-btn iq-btn--primary iq-btn--sm" onClick={doCreate} disabled={pending}>{t("Create")}</button>
          </div>
        )}
        {mode === "join" && (
          <div className="row mt-4" style={csx("gap:8px")}>
            <input
              className="iq-input"
              autoFocus
              value={code}
              placeholder={t("Enter the group code")}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && doJoin()}
            />
            <button className="iq-btn iq-btn--primary iq-btn--sm" onClick={doJoin} disabled={pending}>{t("Join")}</button>
          </div>
        )}
        {limits && (
          <p className="muted iq-glimits">
            {limits.plan === "pro"
              ? t("Pro: unlimited groups and members.")
              : t("Created {created} of {cl} · joined {joined} of {jl} · {members} per group you own", {
                  created: limits.created,
                  cl: limits.create_limit,
                  joined: limits.joined,
                  jl: limits.join_limit,
                  members: limits.member_limit < 0 ? t("unlimited members") : t("up to {n} members", { n: limits.member_limit }),
                })}
          </p>
        )}
        {upsell ? (
          <div className="mt-4">
            <UpgradeNotice reason={upsell} />
          </div>
        ) : (
          err && <p style={csx("color:var(--red-text);font-size:12px;margin-top:8px")}>{err}</p>
        )}
      </div>

      <div className="iq-card iq-card__pad mb-4 iq-creator">
        <div className="iq-creator__head">
          <span className="iq-rec__ic"><Icon name="ic-trophy" className="ic ic-18" /></span>
          <div>
            <h3>{t("Group Creator Program: get paid for a busy group")}</h3>
            <p className="muted">
              {t("Build a job group people actually use. At 50 active members you get Rp25.000, at 150 Rp75.000, at 500 Rp250.000 in total, paid in rupiah. Groups on Plus or Pro have no member cap.")}
            </p>
          </div>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="iq-card iq-card__pad muted">
          {t("You are not in any group yet. Create one and share the code with friends who share your interest, or join with a code you received.")}
        </div>
      ) : (
        <div className="iq-grid iq-grid--3">
          {groups.map((g) => (
            <div
              key={g.id}
              className="iq-icard iq-icard--blue"
              onClick={() => router.push("/groups/" + g.id)}
              onMouseEnter={() => router.prefetch("/groups/" + g.id)}
            >
              <div className="iq-icard__top">
                <span className="iq-rec__ic"><Icon name="ic-users" className="ic ic-18" /></span>
                <div>
                  <div className="iq-icard__title">{g.name}</div>
                  <div className="iq-icard__sub">{g.owner_id === currentUserId ? t("Owner") : t("Member")}</div>
                </div>
              </div>
              <div className="iq-icard__meta">{t("Code {code} · {members} members · {jobs} jobs", { code: g.join_code, members: g.member_count, jobs: g.internship_count })}</div>
              <div className="iq-icard__foot">
                <span className="iq-open-btn">{t("Open group")}</span>
                <Icon name="ic-arrow-right" className="ic ic-18" />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
