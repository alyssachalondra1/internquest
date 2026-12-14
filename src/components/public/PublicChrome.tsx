import Link from "next/link"
import { Mascot } from "@/components/Mascot"

/* Navigasi dan footer bersama untuk landing dan halaman harga. */
export function PublicNav({ loggedIn, current }: { loggedIn: boolean; current: "home" | "pricing" }) {
  const home = current === "home"
  return (
    <nav className="slp-nav" aria-label="Utama">
      <Link className="slp-logo" href="/" aria-label="Sloe, ke beranda">
        <span className="slp-logo__face" aria-hidden="true">
          <Mascot src="/momoface1.png" fluid alt="" />
        </span>
        sloe
      </Link>
      <ul className="slp-navlinks">
        <li>
          <Link href={home ? "#cara-kerja" : "/#cara-kerja"}>Cara kerja</Link>
        </li>
        <li>
          <Link href={home ? "#grup" : "/#grup"}>Grup loker</Link>
        </li>
        <li>
          <Link href={home ? "#kampanye" : "/#kampanye"}>Premium gratis</Link>
        </li>
        <li>
          <Link href={home ? "#harga" : "/pricing"} aria-current={current === "pricing" ? "page" : undefined}>
            Harga
          </Link>
        </li>
      </ul>
      <div className="slp-navr">
        {loggedIn ? (
          <Link className="slp-btn slp-btn--light slp-btn--sm" href="/dashboard">
            Buka dashboard
          </Link>
        ) : (
          <>
            <Link className="slp-navr__login" href="/login">
              Masuk
            </Link>
            <Link className="slp-btn slp-btn--light slp-btn--sm" href="/login?mode=signup">
              Daftar gratis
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
      Sloe · <Link href="/">Beranda</Link>
      <Link href="/pricing">Harga</Link>
      <Link href="/terms">Syarat</Link>
      <Link href="/privacy">Privasi</Link>
      <Link href="/refund">Refund</Link>
      <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>
      <div className="slp-foot__line">Dibuat bersama Momo, kebanyakan sambil rebahan.</div>
    </footer>
  )
}
