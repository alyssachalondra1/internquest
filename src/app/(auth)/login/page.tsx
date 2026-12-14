"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import Script from "next/script"
import Link from "next/link"
import "../../public.css"
import { Mascot, preloadMascots } from "@/components/Mascot"
import { MascotLottie } from "@/components/MascotLottie"
import { LoadingTips } from "@/components/LoadingTips"
import { storeLang, LANG_EVENT } from "@/lib/i18n/core"
import { LOGIN_COPY, type Lang } from "@/lib/login-copy"
import { Icon } from "@/components/Icons"
import { createClient } from "@/lib/supabase/client"

// Minimal Google Identity Services surface — used directly so we don't pull in
// a dependency just to render one button.
type GsiId = {
  initialize: (options: {
    client_id: string
    callback: (response: { credential: string }) => void
    ux_mode?: "popup" | "redirect"
    auto_select?: boolean
  }) => void
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GsiId } }
  }
}

// Public Google OAuth client id. When set, Google sign-in runs entirely on our
// own origin (no *.supabase.co hop); when unset we fall back to the redirect flow.
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
// Where to land after signing in. Same-site paths only (no open redirect).
function safeDest(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) {
    return "/dashboard"
  }
  return raw
}
const callbackUrl = (dest: string) => window.location.origin + "/auth/callback?next=" + encodeURIComponent(dest)

// Momo yang bergelayut di tepi atas kartu login.
const HERO_IMAGE = "/welcomee.png"

// Login page language: localStorage `sloe-lang`, English by default like the app.
const LANG_KEY = "sloe-lang"
const LANG_EVT = LANG_EVENT
function readLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === "id" ? "id" : "en"
  } catch {
    return "en"
  }
}
function subscribeLang(cb: () => void) {
  window.addEventListener(LANG_EVT, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(LANG_EVT, cb)
    window.removeEventListener("storage", cb)
  }
}
function setLang(l: Lang) {
  // Same key as the app's language setting: localStorage for this page, a cookie for
  // the server-rendered app pages.
  storeLang(l)
}

export default function LoginPage() {
  const router = useRouter()
  const lang = useSyncExternalStore(subscribeLang, readLang, () => "en" as Lang)
  const t = LOGIN_COPY[lang]
  // Pesan error dari handler async memakai bahasa terbaru lewat ref.
  const tRef = useRef(t)
  useEffect(() => {
    tRef.current = t
  }, [t])
  const [step, setStep] = useState<"welcome" | "password" | "magic" | "reset">("welcome")
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [sent, setSent] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // Read once from the URL. Not rendered, so server and client markup match.
  const [dest] = useState(() => {
    if (typeof window === "undefined") return "/dashboard"
    const p = new URLSearchParams(window.location.search)
    // A plan picked on /pricing brings the buyer back there after sign-up.
    return safeDest(p.get("next") ?? (p.get("plan") ? "/pricing" : null))
  })
  // Google's callback is registered once, so it reads the destination from a ref.
  const destRef = useRef(dest)
  useEffect(() => {
    destRef.current = dest
  }, [dest])
  const gsiMountRef = useRef<HTMLDivElement>(null)
  const gsiReadyRef = useRef(false)

  // Warm the one image this screen uses so it does not pop in late.
  useEffect(() => {
    preloadMascots([HERO_IMAGE])
  }, [])

  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    if (p.get("mode") === "signup") {
      setMode("signup")
      setStep("password")
    }
    if (p.get("error") === "auth") {
      setMsg(tRef.current.errAuthLink)
      setStep("magic")
    }
  }, [])

  // Fallback only (no client id configured): the redirect flow, which exposes
  // the *.supabase.co domain.
  async function googleRedirect() {
    setLoading(true)
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl(dest) },
    })
  }

  // Google Identity Services: sign in with the Google-issued ID token on our
  // own origin — no page ever touches *.supabase.co.
  const initGoogle = useCallback(() => {
      const gsi = window.google?.accounts?.id
      const mount = gsiMountRef.current
      if (!GOOGLE_CLIENT_ID || !gsi || !mount) return
      // initialize() once; the welcome step can remount, so the button itself is
      // re-rendered on every mount (a fresh mount node is empty).
      if (!gsiReadyRef.current) {
        gsiReadyRef.current = true
        gsi.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: "popup",
          callback: async (res) => {
            setLoading(true)
            const supabase = createClient()
            const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: res.credential })
            if (error) {
              setMsg(tRef.current.errGoogle)
              setLoading(false)
              return
            }
            router.push(destRef.current)
            router.refresh()
          },
        })
      }
      // Render Google's own button invisibly on top of our styled button: the
      // visual design stays, and the clickable control is Google's real button.
      mount.innerHTML = ""
      gsi.renderButton(mount, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        logo_alignment: "left",
        width: Math.min(400, Math.round(mount.offsetWidth || 320)),
      })
    }, [router])

  useEffect(() => {
    if (step === "welcome") initGoogle()
  }, [step, initGoogle])

  async function passwordAuth() {
    setMsg(null)
    if (!email.trim() || !password.trim()) {
      setMsg(tRef.current.errNeedBoth)
      return
    }
    setLoading(true)
    const supabase = createClient()
    if (mode === "signup") {
      const { data: signUpData, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: callbackUrl(dest),
        },
      })
      setLoading(false)
      if (error) {
        setMsg(error.message)
        return
      }
      // Supabase returns a user with an empty identities array when the email is
      // already registered (the identity is hidden to prevent enumeration).
      if (signUpData.user && (signUpData.user.identities?.length ?? 0) === 0) {
        setMsg(tRef.current.errRegistered)
        setMode("signin")
        return
      }
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        router.push(dest)
        router.refresh()
      } else {
        setMsg(tRef.current.created)
        setMode("signin")
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      setLoading(false)
      if (error) {
        setMsg(tRef.current.errWrong)
        return
      }
      router.push(dest)
      router.refresh()
    }
  }

  async function emailLink() {
    setMsg(null)
    if (!email.trim()) {
      setMsg(tRef.current.errNeedEmail)
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: callbackUrl(dest),
        data: { full_name: name },
      },
    })
    setLoading(false)
    if (error) setMsg(error.message)
    else setSent(true)
  }

  async function sendReset() {
    setMsg(null)
    if (!email.trim()) {
      setMsg(tRef.current.errNeedEmail)
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    })
    setLoading(false)
    if (error) setMsg(error.message)
    else setResetSent(true)
  }

  const back = (to: "welcome" | "password") => (
    <button className="slp-lg__back" onClick={() => { setStep(to); setMsg(null) }}>
      <Icon name="ic-back" className="ic ic-18" /> {t.back}
    </button>
  )
  const err = msg && <p className="slp-lg__err" role="alert">{msg}</p>

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={initGoogle} />
      <main className="slp slp-lg">
        <div className="slp-lg__bar slp-wrap">
          <Link className="slp-logo" href="/" aria-label={t.home}>
            <span className="slp-logo__face" aria-hidden="true">
              <Mascot src="/momoface1.png" fluid alt="" />
            </span>
            sloe
          </Link>
          <div className="slp-lg__lang" role="group" aria-label="Bahasa / Language">
            <button aria-pressed={lang === "id"} onClick={() => setLang("id")}>ID</button>
            <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
        </div>

        <div className="slp-wrap slp-lg__grid">
          <section className="slp-lg__pitch">
            <span className="slp-tag">{t.tag}</span>
            <h1>{t.pitchTitle}</h1>
            <p>{t.pitch}</p>
            <ul className="slp-rules">
              {t.points.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <div className="slp-lg__scene" aria-hidden="true">
              <MascotLottie src="/sloth-beanbag.json" fallback="/mascot-hero.png" fluid ratio={1.35} size={420} loop />
            </div>
          </section>

          <div className="slp-lg__cardwrap">
            <div className="slp-hangcard slp-lg__card">
              <div className="slp-hang" aria-hidden="true">
                <Mascot src={HERO_IMAGE} fluid priority alt="" />
              </div>

              {step === "welcome" && (
                <div>
                  <h2 className="slp-lg__title">{t.welcome}</h2>
                  <p className="slp-lg__sub">{t.welcomeSub}</p>
                  {err}
                  {GOOGLE_CLIENT_ID ? (
                    <div className="slp-lg__google">
                      <div className="slp-lg__opt" aria-hidden="true">
                        <b className="slp-lg__g">G</b> {t.google}
                      </div>
                      <div ref={gsiMountRef} className="slp-lg__gsi" />
                    </div>
                  ) : (
                    <button className="slp-lg__opt" onClick={googleRedirect} disabled={loading}>
                      <b className="slp-lg__g">G</b> {t.google}
                    </button>
                  )}
                  <p className="slp-lg__hint">{t.googleHint}</p>
                  <div className="slp-lg__or">{t.or}</div>
                  <button className="slp-lg__opt" onClick={() => { setStep("password"); setMsg(null) }}>
                    <Icon name="ic-user" /> {t.withPassword}
                  </button>
                  <button className="slp-lg__opt" onClick={() => { setStep("magic"); setMsg(null) }}>
                    <Icon name="ic-mail" /> {t.withLink}
                  </button>
                </div>
              )}

              {step === "password" && (
                <div>
                  {back("welcome")}
                  <h2 className="slp-lg__title slp-lg__title--left">{mode === "signup" ? t.signUpTitle : t.signInTitle}</h2>
                  <p className="slp-lg__sub slp-lg__sub--left">{mode === "signup" ? t.signUpSub : t.signInSub}</p>
                  {mode === "signup" && (
                    <label className="slp-lg__field">
                      <span>{t.name}</span>
                      <input className="slp-lg__input" placeholder={t.namePh} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                    </label>
                  )}
                  <label className="slp-lg__field">
                    <span>{t.email}</span>
                    <input className="slp-lg__input" type="email" placeholder="kamu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                  </label>
                  <label className="slp-lg__field">
                    <span>{t.password}</span>
                    <input
                      className="slp-lg__input"
                      type="password"
                      placeholder={t.passwordPh}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && passwordAuth()}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    />
                  </label>
                  {mode === "signin" && (
                    <div className="slp-lg__right">
                      <button className="slp-lg__link" onClick={() => { setStep("reset"); setMsg(null); setResetSent(false) }}>{t.forgot}</button>
                    </div>
                  )}
                  {err}
                  <button className="slp-btn slp-btn--full" onClick={passwordAuth} disabled={loading}>
                    {loading ? t.working : mode === "signup" ? t.signUpBtn : t.signInBtn}
                  </button>
                  <p className="slp-lg__swap">
                    {mode === "signup" ? t.haveAccount : t.noAccount}
                    <button className="slp-lg__link" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setMsg(null) }}>
                      {mode === "signup" ? t.signInHere : t.signUpHere}
                    </button>
                  </p>
                </div>
              )}

              {step === "magic" && (
                <div>
                  {back("welcome")}
                  <h2 className="slp-lg__title slp-lg__title--left">{t.linkTitle}</h2>
                  <p className="slp-lg__sub slp-lg__sub--left">{t.linkSub}</p>
                  {sent ? (
                    <div className="slp-paid" role="status"><b>{t.checkEmail}. </b>{t.linkSent(email)}</div>
                  ) : (
                    <>
                      <label className="slp-lg__field">
                        <span>{t.name}</span>
                        <input className="slp-lg__input" placeholder={t.namePh} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                      </label>
                      <label className="slp-lg__field">
                        <span>{t.email}</span>
                        <input className="slp-lg__input" type="email" placeholder="kamu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                      </label>
                      {err}
                      <button className="slp-btn slp-btn--full" onClick={emailLink} disabled={loading}>
                        {loading ? t.sending : t.sendLink}
                      </button>
                    </>
                  )}
                </div>
              )}

              {step === "reset" && (
                <div>
                  {back("password")}
                  <h2 className="slp-lg__title slp-lg__title--left">{t.resetTitle}</h2>
                  <p className="slp-lg__sub slp-lg__sub--left">{t.resetSub}</p>
                  {resetSent ? (
                    <div className="slp-paid" role="status"><b>{t.checkEmail}. </b>{t.resetSent(email)}</div>
                  ) : (
                    <>
                      <label className="slp-lg__field">
                        <span>{t.email}</span>
                        <input className="slp-lg__input" type="email" placeholder="kamu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendReset()} autoComplete="email" />
                      </label>
                      {err}
                      <button className="slp-btn slp-btn--full" onClick={sendReset} disabled={loading}>
                        {loading ? t.sending : t.sendReset}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Tips Momo selama proses masuk berjalan (Google, password, link). */}
              <LoadingTips active={loading} delayMs={700} compact />

              <p className="slp-lg__legal">
                {t.terms} <Link href="/terms">{t.termsLink}</Link> · <Link href="/privacy">{t.privacyLink}</Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}
