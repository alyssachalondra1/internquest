import Link from "next/link"
import { Mascot } from "@/components/Mascot"

/* Shared navigation and footer for the landing and pricing pages. */
export function PublicNav({ loggedIn, current }: { loggedIn: boolean; current: "home" | "pricing" }) {
  const home = current === "home"
  return (
    <nav className="slp-nav" aria-label="Main">
      <Link className="slp-logo" href="/" aria-label="Sloe home">
        <span className="slp-logo__face" aria-hidden="true">
          <Mascot src="/momoface1.png" fluid alt="" />
        </span>
        sloe
      </Link>
      <ul className="slp-navlinks">
        <li>
          <Link href={home ? "#cara-kerja" : "/#cara-kerja"}>How it works</Link>
        </li>
        <li>
          <Link href={home ? "#grup" : "/#grup"}>Job groups</Link>
        </li>
        <li>
          <Link href={home ? "#kampanye" : "/#kampanye"}>Free Premium</Link>
        </li>
        <li>
          <Link href={home ? "#harga" : "/pricing"} aria-current={current === "pricing" ? "page" : undefined}>
            Pricing
          </Link>
        </li>
      </ul>
      <div className="slp-navr">
        {loggedIn ? (
          <Link className="slp-btn slp-btn--light slp-btn--sm" href="/dashboard">
            Open dashboard
          </Link>
        ) : (
          <>
            <Link className="slp-navr__login" href="/login">
              Log in
            </Link>
            <Link className="slp-btn slp-btn--light slp-btn--sm" href="/login?mode=signup">
              Sign up free
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}

export function PublicFooter() {
  return (
    <footer className="slp-foot">
      Sloe · <Link href="/">Home</Link>
      <Link href="/pricing">Pricing</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/refund">Refund</Link>
      <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>
      <div className="slp-foot__line">Made with Momo, mostly lying down.</div>
    </footer>
  )
}
