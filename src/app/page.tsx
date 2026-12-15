import Link from "next/link"
import "./public.css"
import { Mascot } from "@/components/Mascot"
import { MascotLottie } from "@/components/MascotLottie"
import { TestimonialForm } from "@/components/TestimonialForm"
import { PublicMotion } from "@/components/public/PublicMotion"
import { PublicFooter, PublicNav } from "@/components/public/PublicChrome"
import { createClient } from "@/lib/supabase/server"
import { getPublicTestimonials, getPublicUserCount, MIN_PUBLIC_USER_COUNT } from "@/lib/public-data"
import { OFFICIAL_GROUPS, groupJoinPath } from "@/lib/official-groups"
import { CREATOR_TIERS, rupiah } from "@/lib/creator-rewards"
import { UGC_TIERS } from "@/lib/ugc"
import { PLAN_PRICE_TEXT } from "@/lib/plans"

export const metadata = {
  title: "Sloe · Win the job hunt, lazily",
  description:
    "Screenshot a job poster and Sloe records the company, role and closing date. Deadline reminders, CV match scores, cover letter drafts and job groups for every faculty. Free to start.",
}

/* Three steps per application. XP values follow src/app/actions/internships.ts:
   adding a job +10 XP, status Applied +25 XP. Setting a date gives no XP. */
const RUN = [
  { t: "Add", d: "Paste a link, a poster or a screenshot of the opening. Sloe fills in the company, the role and the closing date.", xp: "+10 XP" },
  { t: "Date it", d: "One closing date, one reminder on your calendar. Roles about to close rise to the top of your dashboard.", xp: "Automatic reminder" },
  { t: "Send", d: "Check your checklist and CV match score, then apply. Mark it Applied and the XP lands.", xp: "+25 XP" },
]

const FEATURES = [
  {
    art: "/mascot-auth-1.png",
    t: "Save a role in one paste",
    d: "Sloe reads the poster or screenshot, so you never retype the company name or the closing date.",
    chip: "Link · poster · screenshot",
  },
  {
    art: "/mascot-ai.png",
    t: "CV match score",
    d: "See how well your CV fits each role, with the keywords it is still missing.",
    chip: "1 AI action per check",
  },
  {
    art: "/mascot-quest.png",
    t: "Cover letters and HR emails",
    d: "Sloe drafts the cover letter and the email to HR from your CV and the posting. You just polish it.",
    chip: "Built from your own CV",
  },
]

/* Real badges from src/lib/achievements.ts (same names as in the app). */
const BADGES = [
  { art: "/icon-xp.png", t: "First Application", d: "Send your first application", lock: false },
  { art: "/icon-streak.png", t: "7 Day Streak", d: "Show up 7 days in a row", lock: false },
  { art: "/mascot-streak.png", t: "Interview Star", d: "Reach the interview stage", lock: false },
  { art: "/mascot-confirm.png", t: "Offer Getter", d: "Keep playing to unlock it", lock: true },
]

/* Plan summary. Prices from lib/plans.ts, same content as /pricing. */
const PRICES = [
  {
    name: "Free",
    price: "Rp0",
    cadence: "forever",
    blurb: "For your first handful of applications.",
    features: ["3 AI actions a day", "3 poster reads a day", "Join 3 groups, 10 members in yours"],
    hot: false,
    href: (u: boolean) => (u ? "/dashboard" : "/login?mode=signup"),
    cta: (u: boolean) => (u ? "Open dashboard" : "Start free"),
  },
  {
    name: "Plus",
    price: PLAN_PRICE_TEXT.plus,
    cadence: "per month",
    blurb: "For the month you apply seriously.",
    features: ["100 AI actions a month", "Unlimited members in your groups", "Cover letters, HR emails, portfolio"],
    hot: true,
    href: (u: boolean) => (u ? "/pricing" : "/login?mode=signup&plan=plus"),
    cta: () => "Choose Plus",
  },
  {
    name: "Pro",
    price: PLAN_PRICE_TEXT.pro,
    cadence: "per month",
    blurb: "For a full search across several tracks.",
    features: ["300 AI actions a month", "Unlimited groups", "Early access to new AI features"],
    hot: false,
    href: (u: boolean) => (u ? "/pricing" : "/login?mode=signup&plan=pro"),
    cta: () => "Choose Pro",
  },
]

const TRUST = [
  {
    t: "Your data stays yours",
    d: "Your CV and applications open only from your own account, over an encrypted connection. We never sell your data or use it for ads.",
    href: "/privacy",
    link: "Read the privacy policy",
  },
  {
    t: "Delete any time",
    d: "Delete your account yourself from Settings. Your profile, CV, applications and AI history go with it, permanently.",
    href: "/privacy",
    link: "How deletion works",
  },
  {
    t: "Free first, pay only if you need to",
    d: "Free needs no card. Paid plans never auto-renew and can be refunded within 14 days while fewer than 10 AI actions have been used.",
    href: "/refund",
    link: "See the refund policy",
  },
]

const FAQ = [
  {
    q: "Who is Momo?",
    a: "Your guide in Sloe. A very relaxed sloth with a very tidy plan to get you hired.",
  },
  {
    q: "Is Sloe really free?",
    a: "Yes. Free gives you 3 AI actions and 3 automatic poster reads a day, refilled at midnight WIB. The job list, calendar and checklists have no limits. No card needed.",
  },
  {
    q: "Is Sloe only for internships?",
    a: "No. You can track full-time, part-time, contract, remote and internship roles.",
  },
  {
    q: "How do I join a job group?",
    a: "Sign in, open Groups, and type the code, for example SLOEFT. The official codes are for job seekers in Indonesia, so every opening in them is located in Indonesia. Free accounts can join 3 groups and save 10 group jobs to their tracker every day.",
  },
  {
    q: "What is the difference between Free, Plus and Pro?",
    a: "The tracker is the same. Plus (Rp19,900 a month) gives 100 AI actions and Pro (Rp39,900 a month) gives 300, with bigger group limits. No auto-renew.",
  },
]

function Stars({ n }: { n: number }) {
  const r = Math.max(0, Math.min(5, Math.round(n)))
  return (
    <span className="slp-stars" aria-label={r + " out of 5 stars"}>
      {"★".repeat(r)}
      {"☆".repeat(5 - r)}
    </span>
  )
}

export default async function Landing() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Public lists are cached and shared between visitors (lib/public-data).
  const [list, rawCount] = await Promise.all([getPublicTestimonials(), getPublicUserCount()])
  const avg = list.length ? list.reduce((s, t) => s + (t.rating || 0), 0) / list.length : 0
  const userCount = rawCount !== null && rawCount >= MIN_PUBLIC_USER_COUNT ? rawCount : null

  let myName = ""
  let myTestimonial: { display_name: string; rating: number; body: string } | null = null
  if (user) {
    const [{ data: profile }, { data: mine }] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("id", user.id).single(),
      supabase.from("testimonials").select("display_name, rating, body").eq("user_id", user.id).maybeSingle(),
    ])
    myName = profile?.full_name ?? ""
    myTestimonial = (mine as { display_name: string; rating: number; body: string } | null) ?? null
  }

  const start = user ? "/dashboard" : "/login?mode=signup"
  const claimHref = user ? "/profile#campaign" : "/login?mode=signup&next=" + encodeURIComponent("/profile#campaign")

  return (
    <main className="slp" id="slp-home">
      <PublicMotion rootId="slp-home" />

      <header className="slp-hero" data-bg="#ffe9f7" data-bg-dark="#1c1229">
        <div className="slp-wrap">
          <PublicNav loggedIn={!!user} current="home" />
          <div className="slp-hgrid">
            <div data-rv>
              <span className="slp-tag">Job hunting, now with XP</span>
              <h1>Beat the job game. Lazily.</h1>
              <p className="slp-hero__sub">
                Save roles from a screenshot, set the closing date, apply, and earn XP at every step. Momo handles the boring
                parts. 3 free AI actions a day, no card needed.
              </p>
              <div className="slp-row">
                <Link className="slp-btn slp-btn--light" href={start}>
                  {user ? "Open dashboard" : "Start free"}
                </Link>
                <a className="slp-btn slp-btn--soft" href="#momo">
                  Meet Momo
                </a>
              </div>
              {userCount !== null && (
                <p className="slp-proof">
                  <b>{userCount.toLocaleString("en-US")}</b> people already have a Sloe account
                </p>
              )}
            </div>
            <div className="slp-stage" data-rv>
              <div className="slp-stage__momo">
                <MascotLottie
                  src="/sloth-beanbag.json"
                  fallback="/mascot-hero.png"
                  fluid
                  ratio={1.35}
                  size={560}
                  loop
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="slp-sec" id="cara-kerja" data-bg="#fff6e8" data-bg-dark="#1d1426">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>One application, three steps</h2>
            <p>Every application is one short run. Finish the steps, collect the XP.</p>
          </div>
          <div className="slp-runs">
            {RUN.map((s, i) => (
              <div key={s.t} className="slp-step" data-rv>
                <div className={"slp-step__node slp-step__node--" + (i + 1)}>{i + 1}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
                <span className="slp-xp">{s.xp}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="slp-sec" id="fitur" data-bg="#f3e6ff" data-bg-dark="#1b1430">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>What Momo does for you</h2>
            <p>The things that usually end up scattered across your camera roll, notes to self, calendar and inbox.</p>
          </div>
          <div className="slp-cards">
            {FEATURES.map((f) => (
              <article key={f.t} className="slp-card" data-rv>
                <div className="slp-card__ic">
                  <svg className="slp-card__rings" viewBox="0 0 200 170" aria-hidden="true">
                    <ellipse cx="100" cy="85" rx="82" ry="58" transform="rotate(-18 100 85)" />
                    <ellipse cx="100" cy="85" rx="68" ry="48" transform="rotate(14 100 85)" />
                    <ellipse cx="100" cy="85" rx="54" ry="42" transform="rotate(-44 100 85)" />
                  </svg>
                  <div className="slp-card__art">
                    <Mascot src={f.art} fluid alt="" />
                  </div>
                </div>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
                <span className="slp-chip">{f.chip}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="slp-sec" id="grup" data-bg="#e6f1ff" data-bg-dark="#131a2c">
        <div className="slp-wrap slp-split">
          <div data-rv>
            <span className="slp-tag slp-tag--blue">New · Indonesia</span>
            <h2>Job groups for your major. Just enter a code.</h2>
            <p>
              The Sloe team collects entry-level openings in Indonesia from LinkedIn into one group per faculty, plus one for
              internships. Search and filter by major, city or company type, then save the ones you like to your tracker.
              Free to join.
            </p>
            <p className="slp-note">
              These codes are for job seekers in Indonesia: every opening is located in Indonesia. Outside Indonesia? Create
              your own group and share its code with friends.
            </p>
            <p className="slp-note">Free accounts can join 3 groups and save 10 group jobs to their tracker every day.</p>
          </div>
          <div className="slp-codes">
            {OFFICIAL_GROUPS.map((g) => (
              <Link key={g.code} className="slp-code" href={groupJoinPath(g.code)} data-rv>
                <span className="slp-code__kode">{g.code}</span>
                <span className="slp-code__txt">
                  <b>{g.name}</b>
                  <span>{g.majors}</span>
                </span>
                <span className="slp-code__go" aria-hidden="true">
                  ↗
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="slp-sec" id="kampanye" data-bg="#fff4cf" data-bg-dark="#221a16">
        <div className="slp-wrap">
          <div className="slp-campaign">
            <div data-rv>
              <span className="slp-tag">Creator campaign</span>
              <h2 className="slp-h2big">
                Post about Sloe, get Premium free
              </h2>
              <ul className="slp-rules">
                <li>Make an honest video, photo or thread about using Sloe on TikTok, Instagram, X, Threads or YouTube.</li>
                <li>Mention or tag Sloe in your post, and keep the post public.</li>
                <li>Once your views pass a target, claim the reward from your Profile.</li>
                <li>Reached the next tier? Claim again and get the extra days.</li>
              </ul>
            </div>
            <div data-rv>
              <div className="slp-campaign__art">
                <Mascot src="/mascot-success.png" fluid alt="" />
              </div>
            </div>
          </div>
          <div className="slp-tiers">
            {UGC_TIERS.map((t) => (
              <div key={t.id} className="slp-tier" data-rv>
                <b>{t.minViews >= 1000 ? t.minViews / 1000 + "K" : t.minViews}</b>
                <small>views</small>
                <span>{t.reward}</span>
              </div>
            ))}
          </div>
          <div className="slp-row" data-rv>
            <Link className="slp-btn" href={claimHref}>
              {user ? "Claim in Profile" : "Sign up, then claim"}
            </Link>
            <span className="slp-note">Every claim is reviewed by the Sloe team within 1 to 2 working days.</span>
          </div>

          <div className="slp-campaign slp-creator" data-rv>
            <div>
              <span className="slp-tag slp-tag--blue">Group Creator Program</span>
              <h3>Run a job group people use? Get paid in rupiah.</h3>
              <p>
                Create a group, fill it with good openings, and share the code. When your group reaches 50, 150 or 500
                active members, claim Rp25.000, Rp75.000 or Rp250.000 in total. Active means a member who has stayed
                3 days and saves jobs to their own tracker.
              </p>
              <p className="slp-note">
                Free groups hold up to 10 members. Plus and Pro remove the cap, so a growing group needs one of them.
              </p>
            </div>
            <div className="slp-tiers slp-tiers--3">
              {CREATOR_TIERS.map((c) => (
                <div key={c.id} className="slp-tier">
                  <b>{c.minMembers}</b>
                  <small>active members</small>
                  <span>{rupiah(c.amountIdr)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="slp-sec" data-bg="#e6f1ff" data-bg-dark="#151a2e">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>The trophy shelf</h2>
            <p>Collect them all. Yes, even that last one.</p>
          </div>
          <div className="slp-shelf">
            {BADGES.map((b) => (
              <div key={b.t} className={"slp-bdg" + (b.lock ? " slp-bdg--lock" : "")} data-rv>
                <div className="slp-bdg__art">
                  <Mascot src={b.art} fluid alt="" />
                </div>
                <h3>{b.t}</h3>
                <p>{b.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="slp-sec" id="momo" data-bg="#fff4cf" data-bg-dark="#211a1a">
        <div className="slp-wrap slp-split">
          <div data-rv>
            <span className="slp-tag slp-tag--blue">Your guide</span>
            <h2>Meet Momo</h2>
            <p>
              Momo is a sloth who has lived in the city for a long time. The news about how hard job hunting has become got to
              him, so he stepped in. A sharp mind, low energy, no wasted moves. He builds shortcuts so you can win without lifting
              many fingers.
            </p>
            <span className="slp-quote">Lazy on purpose.</span>
          </div>
          <div className="slp-tiles">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className={"slp-tile slp-tile--" + n} data-rv>
                <Mascot src={"/momoface" + n + ".png"} fluid alt="" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="slp-sec" id="aman" data-bg="#f3e6ff" data-bg-dark="#1b1430">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Your data is safe, and the decisions stay yours</h2>
            <p>The three questions people ask most before they upload a CV.</p>
          </div>
          <div className="slp-cards">
            {TRUST.map((g) => (
              <div key={g.t} className="slp-mini" data-rv>
                <h3>{g.t}</h3>
                <p>{g.d}</p>
                <Link href={g.href}>{g.link}</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="slp-sec" id="harga" data-bg="#fff6e8" data-bg-dark="#1d1426">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Pick your plan</h2>
            <p>Start free. When you are applying hard, step up to Plus or Pro for just that month, with no auto-renew.</p>
          </div>
          <div className="slp-plans">
            {PRICES.map((p) => (
              <article key={p.name} className={"slp-plan slp-plan--mini" + (p.hot ? " slp-plan--hot" : "")} data-rv>
                {p.hot && <span className="slp-plan__pill">Most picked</span>}
                <h3>{p.name}</h3>
                <p className="slp-plan__for">{p.blurb}</p>
                <div className="slp-price">
                  {p.price}
                  <small>{p.cadence}</small>
                </div>
                <ul>
                  {p.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <Link className={"slp-btn slp-btn--full" + (p.hot ? "" : " slp-btn--white")} href={p.href(!!user)}>
                  {p.cta(!!user)}
                </Link>
              </article>
            ))}
          </div>
          <div className="slp-plans__more" data-rv>
            <Link className="slp-btn slp-btn--tint" href="/pricing">
              Compare every feature
            </Link>
            <span className="slp-note">Top up 10 AI actions for Rp10,000 · pay with GoPay or a virtual account, or by card from abroad</span>
          </div>
        </div>
      </section>

      <section className="slp-sec" id="ulasan" data-bg="#fff6e8" data-bg-dark="#1d1426">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>What people say</h2>
            <p>Reviews from people who used Sloe during their job hunt.</p>
          </div>
          {list.length > 0 ? (
            <>
              <div className="slp-avg" data-rv>
                <b>{avg.toFixed(1)}</b>
                <Stars n={avg} />
                <span>{list.length} reviews</span>
              </div>
              <div className="slp-reviews">
                {list.map((t) => (
                  <div key={t.id} className="slp-review" data-rv>
                    <Stars n={t.rating} />
                    <p>{t.body}</p>
                    <small>{t.display_name}</small>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="slp-note">No reviews yet. Be the first to share yours.</p>
          )}
          <div className="slp-formcard" data-rv>
            <TestimonialForm loggedIn={!!user} defaultName={myName} existing={myTestimonial} />
            <p className="slp-formcard__note">
              Reviews are public. Only the display name you choose is shown, and you can edit your review any time.
            </p>
          </div>
        </div>
      </section>

      <section className="slp-sec" id="faq" data-bg="#e8f9ee" data-bg-dark="#13221b">
        <div className="slp-wrap slp-fgrid">
          <div data-rv>
            <h2>Questions people ask</h2>
            <div className="slp-fgrid__momo">
              <Mascot src="/mascot-confirm.png" fluid alt="" />
            </div>
          </div>
          <div className="slp-qa">
            {FAQ.map((f, i) => (
              <details key={f.q} open={i === 0} data-rv>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="slp-end" data-bg="#ffe6f6" data-bg-dark="#1f1129">
        <div className="slp-end__card slp-hangcard" data-rv>
          <div className="slp-hang" aria-hidden="true">
            <Mascot src="/welcomee.png" fluid alt="" />
          </div>
          <h2>Your first application is waiting.</h2>
          <p>Free to start. Momo already saved you a seat on the beanbag.</p>
          <div className="slp-ends">
            <Link className="slp-btn" href={start}>
              {user ? "Open dashboard" : "Start free"}
            </Link>
            <Link className="slp-btn slp-btn--tint" href="/pricing">
              See plans
            </Link>
          </div>
        </div>
        <PublicFooter />
      </div>
    </main>
  )
}
