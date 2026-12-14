import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getAuthUser } from "@/lib/supabase/user"
import { Momo } from "@/components/Momo"
import { MomoFace } from "@/components/MascotAvatar"
import { isMascot, moodOf } from "@/lib/mascot"
import { ProfileExtras } from "@/components/ProfileExtras"
import { SubscriptionCard } from "@/components/SubscriptionCard"
import { UgcCampaignCard, type UgcClaimRow } from "@/components/UgcCampaignCard"
import { DeleteAccountButton } from "@/components/DeleteAccountButton"
import { LogoutButton } from "@/components/LogoutButton"
import { StreakCelebration } from "@/components/StreakCelebration"
import { csx } from "@/lib/csx"
import { readQuota } from "@/lib/quota"
import { syncUserPasses } from "@/lib/pass-settle"
import { isConfigured } from "@/lib/midtrans"
import { PLAN_PRICE, discountPrice, prorataCharge } from "@/lib/plans"
import { getT } from "@/lib/i18n/server"

export const dynamic = "force-dynamic"

// Nama file bisa mengandung karakter yang membuat decodeURIComponent melempar
// URIError (mis. '%' yang bukan escape valid). Bungkus supaya tidak crash.
function safeName(url: string | null | undefined, prefix: RegExp): string | null {
  if (!url) return null
  const raw = url.split("/").pop() || ""
  let name = raw
  try {
    name = decodeURIComponent(raw)
  } catch {
    name = raw
  }
  return name.replace(prefix, "")
}

export default async function ProfilePage() {
  const t = await getT()
  const supabase = await createClient()
  const user = await getAuthUser()
  if (!user) redirect("/login")
  // Activate any settled-but-unnotified Midtrans order before reading the plan.
  await syncUserPasses(user.id)
  // Klaim kampanye UGC milik sendiri (RLS select-own + scope user_id). Kosong kalau tabelnya belum ada.
  // Bacaan yang tidak saling bergantung dijalankan bersamaan.
  const [{ data: ugcRows }, { data: profile }, quota, { count: applied }] = await Promise.all([
    // Klaim kampanye UGC milik sendiri (RLS select-own + scope user_id).
    supabase
      .from("ugc_claims")
      .select("id, platform, post_url, claimed_tier, status, granted_tier, review_note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase.from("profiles").select("full_name, email, level, xp, streak_count, avatar_url").eq("id", user.id).single(),
    // AI actions actually available: monthly allowance + purchased top-up actions.
    readQuota(supabase, user.id),
    supabase.from("internships").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ])
  const ugcClaims = (ugcRows ?? []) as UgcClaimRow[]

  // CV & interests fetched separately so the page still works if a column is missing.
  let extra: { cv_url: string | null; cv_text: string | null; interests: string | null } | null = null
  try {
    const { data } = await supabase
      .from("profiles").select("cv_url, cv_text, interests").eq("id", user.id).single()
    extra = (data as any) ?? null
  } catch {}

  // Portfolio is fetched separately so it is safe if the column does not exist yet.
  let portfolio: { portfolio_url: string | null; portfolio_text: string | null } | null = null
  try {
    const { data } = await supabase
      .from("profiles").select("portfolio_url, portfolio_text").eq("id", user.id).single()
    portfolio = (data as any) ?? null
  } catch {}

  // Effective plan comes from the quota read (a lapsed subscription is Free).
  const plan = quota.plan
  // Per-account discount for the strikethrough price; read separately so the
  // page still renders before migration 0010 adds the column.
  let discountPercent = 0
  try {
    const { data } = await supabase.from("profiles").select("discount_percent").eq("id", user.id).single()
    discountPercent = Math.min(100, Math.max(0, Math.round(Number((data as any)?.discount_percent ?? 0) || 0)))
  } catch {}
  // Harga yang ditampilkan di opsi "Tingkatkan paket" Profile: sama persis dengan
  // createCheckout (diskon akun, selisih prorata Plus ke Pro). Server tetap yang menagih.
  const upgrade = {
    checkoutLive: isConfigured(),
    plus: discountPrice(PLAN_PRICE.plus, discountPercent),
    pro:
      plan === "plus" && quota.planEndsAt
        ? discountPrice(prorataCharge("plus", "pro", quota.planEndsAt), discountPercent)
        : discountPrice(PLAN_PRICE.pro, discountPercent),
  }

  const level = profile?.level ?? 1
  const xp = profile?.xp ?? 0
  const target = level * 200
  const levelPct = Math.min(100, Math.round(((xp - (level - 1) * 200) / 200) * 100))

  const hasCv = !!extra?.cv_text
  const cvName = safeName(extra?.cv_url, /^cv-\d+-/)
  const hasPortfolio = !!portfolio?.portfolio_text
  const portfolioName = safeName(portfolio?.portfolio_url, /^portfolio-\d+-/)

  return (
    <section className="iq-screen is-active">
      <StreakCelebration streak={profile?.streak_count ?? 0} />
      <div className="iq-levelcard mb-6" style={csx("max-width:540px;margin-left:auto;margin-right:auto")}>
        {profile?.avatar_url && !isMascot(profile.avatar_url) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="Profile photo" className="iq-avatar-lg" />
        ) : (
          <div className="iq-avatar-lg iq-avatar-lg--mascot">
            <MomoFace mood={moodOf(profile?.avatar_url)} size={104} />
          </div>
        )}
        <h2>Applicant, Level {level}</h2>
        <div className="iq-progress mt-4 mb-3"><div className="iq-progress__fill" style={csx("width:" + levelPct + "%")} /></div>
        <div className="muted" style={csx("font-size:12px")}>{xp} / {target} XP</div>
        <div className="iq-levelstats">
          <div><span className="big-num">{profile?.streak_count ?? 0}</span><small>{t("Day Streak")}</small></div>
          <div><span className="big-num">{quota.credits}</span><small>{t("AI Actions")}</small></div>
          <div><span className="big-num">{applied ?? 0}</span><small>{t("Saved jobs")}</small></div>
        </div>
      </div>
      <div className="iq-grid iq-grid--dash">
        <div className="stack-6">
          <div className="iq-card iq-card__pad">
            <h3 className="mb-4">{t("Personal Information")}</h3>
            <div className="iq-field"><span className="iq-field__k">{t("Name")}</span><span className="iq-field__v">{profile?.full_name || "—"}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Email")}</span><span className="iq-field__v">{profile?.email || user?.email}</span></div>
            <div className="iq-field"><span className="iq-field__k">{t("Level")}</span><span className="iq-field__v">{level}</span></div>
          </div>
          <SubscriptionCard plan={plan} planEndsAt={quota.planEndsAt} discountPercent={discountPercent} credits={quota.credits} dailyLeft={quota.dailyAiLeft} upgrade={upgrade} />
          <UgcCampaignCard claims={ugcClaims} />
          <ProfileExtras hasCv={hasCv} cvName={cvName} interests={extra?.interests ?? null} hasPortfolio={hasPortfolio} portfolioName={portfolioName} avatarUrl={profile?.avatar_url ?? null} plan={plan} />
          <div className="iq-card iq-card__pad iq-mobile-only">
            <h3 className="mb-4">{t("Account")}</h3>
            <LogoutButton />
          </div>
          <div className="iq-card iq-card__pad">
            <h3 className="mb-4">{t("Danger Zone")}</h3>
            <p className="muted mb-4" style={csx("font-size:13px")}>{t("Deleting your account removes everything permanently: saved roles, CV, progress and AI actions. It cannot be undone.")}</p>
            <DeleteAccountButton />
          </div>
        </div>
        <div className="stack-6">
          <div className="iq-sidebyside">
            <Momo size={96} mood="wink" />
            <div className="iq-callout iq-callout--accent">
              <div><b>Keep going, {(profile?.full_name || "").split(" ")[0] || "there"}</b><p className="mt-2 iq-justify">Just {Math.max(0, target - xp)} XP more to Level {level + 1}. Open Sloe every day to keep your streak alive.</p></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
