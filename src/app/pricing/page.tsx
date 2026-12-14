import Link from "next/link"
import { headers } from "next/headers"
import { Mascot } from "@/components/Mascot"
import { Icon } from "@/components/Icons"
import { UpgradeButton } from "@/components/UpgradeButton"
import { csx } from "@/lib/csx"
import { createClient } from "@/lib/supabase/server"
import { readQuota, planCredits } from "@/lib/quota"
import { isConfigured, paymentChannelsText } from "@/lib/midtrans"
import { syncUserPasses } from "@/lib/pass-settle"
import { PLAN_PRICE, PLAN_PRICE_USD_TEXT, prorataCharge, discountPrice, rupiah, fmtDate, daysLeft, type SubPlanId } from "@/lib/plans"
import { polarConfigured } from "@/lib/polar"
import { PromoCodeForm } from "@/components/PromoCodeForm"

export const metadata = {
  title: "Harga",
  description:
    "Sloe gratis untuk mulai. Plus dan Pro menambah aksi AI, grup, dan portfolio builder untuk bulan-bulan saat kamu melamar paling banyak.",
}

type Plan = {
  name: string
  idr: string
  usd: string
  cadence: string
  blurb: string
  cta: string
  href: string
  featured?: boolean
  features: string[]
  planId?: "plus" | "pro"
}

const PLANS: Plan[] = [
  {
    name: "Free",
    idr: "Rp0",
    usd: "$0",
    cadence: "selamanya",
    blurb: "Untuk lamaran-lamaran pertamamu.",
    cta: "Mulai gratis",
    href: "/login?mode=signup",
    features: [
      "3 aksi AI per hari, terisi lagi pukul 00.00 WIB",
      "3 baca poster otomatis per hari",
      "2 grup, masing-masing sampai 10 anggota",
      "Daftar lamaran, kalender, dan checklist tanpa batas",
      "Skor kecocokan CV di setiap lowongan",
    ],
  },
  {
    name: "Plus",
    idr: "Rp19.900",
    usd: PLAN_PRICE_USD_TEXT.plus,
    planId: "plus",
    cadence: "per bulan",
    blurb: "Untuk bulan saat kamu melamar dengan serius.",
    cta: "Pilih Plus",
    href: "/login?mode=signup&plan=plus",
    featured: true,
    features: [
      "100 aksi AI per bulan",
      "Baca screenshot tanpa batas",
      "10 grup, masing-masing sampai 30 anggota",
      "Portfolio builder",
      "Surat lamaran dan email HR dari CV-mu",
      "Semua yang ada di Free",
    ],
  },
  {
    name: "Pro",
    idr: "Rp39.900",
    usd: PLAN_PRICE_USD_TEXT.pro,
    planId: "pro",
    cadence: "per bulan",
    blurb: "Untuk pencarian penuh di beberapa bidang sekaligus.",
    cta: "Pilih Pro",
    href: "/login?mode=signup&plan=pro",
    features: [
      "300 aksi AI per bulan",
      "Baca screenshot tanpa batas",
      "Grup dan anggota tanpa batas",
      "Portfolio builder",
      "Duluan mencoba fitur AI baru",
      "Semua yang ada di Plus",
    ],
  },
]

function questions(payText: string) {
  return [
    {
      q: "Apa yang dihitung sebagai aksi AI",
      a: "Semua yang dikerjakan Sloe dengan model AI: membaca poster atau screenshot, menilai kecocokan CV dengan lowongan, menyusun surat atau email, dan pencarian AI Job Finder. Membuka daftar lamaran dan mencentang checklist tidak memakai aksi.",
    },
    {
      q: "Bisa tetap di paket Free",
      a: "Bisa. Free tetap punya tracker lengkap, kalender, dan checklist tanpa batas. Batasnya hanya pada aksi AI, yang terisi lagi setiap hari pukul 00.00 WIB.",
    },
    {
      q: "Cara bayarnya",
      a: `Di Indonesia, bayar dengan ${payText}. Dari luar Indonesia, bayar dalam dolar AS dengan kartu, Apple Pay, atau Google Pay. Paket aktif begitu pembayaran masuk, dan masa satu bulan dihitung dari saat itu. Kamu juga bisa top-up aksi AI tanpa mengganti paket.`,
    },
    {
      q: "Apakah diperpanjang otomatis",
      a: "Tidak. Setiap pembelian berlaku satu bulan dan tidak ada tagihan otomatis. Kalau masa paket habis, akunmu kembali ke Free dan semua datamu tetap ada.",
    },
    {
      q: "Sudah langganan, bisa beli lagi bulan ini",
      a: "Paket yang sedang berjalan tidak bisa dibeli dua kali dalam bulan yang sama, supaya kamu tidak membayar dobel. Kamu bisa upgrade ke paket lebih tinggi kapan saja. Upgrade langsung aktif dan kamu hanya membayar selisih prorata untuk sisa bulan, tanpa mengubah tanggal berakhir.",
    },
    {
      q: "Bagaimana kalau tidak cocok",
      a: "Ajukan refund dalam 14 hari selama aksi AI yang terpakai masih di bawah 10. Kirim email ke support@sloe.my.id dengan email akun dan nomor order.",
    },
  ]
}

export default async function Pricing({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string; paid?: string; promo?: string }>
}) {
  const sp = await searchParams
  const h = await headers()
  // Vercel sets x-vercel-ip-country; ?currency= lets a VPN user override it.
  const country = (h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry") ?? "").toUpperCase()
  const currency: "IDR" | "USD" =
    sp.currency === "USD" ? "USD" : sp.currency === "IDR" ? "IDR" : country && country !== "ID" ? "USD" : "IDR"
  const usd = currency === "USD"
  const polarLive = polarConfigured()
  const payText = paymentChannelsText()
  const promoCode = (sp.promo ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32)

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  /* Coming back from Midtrans, or just opening the page: bring any pending order
     up to date against Midtrans before reading the quota, so a plan bought while
     the GoPay/QRIS screen was closed activates on this render. Idempotent. */
  const justPaid = sp.paid === "1"
  if (user) await syncUserPasses(user.id)

  const quota = user ? await readQuota(supabase, user.id) : null
  const allowance = quota ? planCredits(quota.plan) : 0
  const totalAllowance = allowance + (quota?.topup ?? 0)
  const usedPct =
    quota && totalAllowance > 0
      ? Math.min(100, Math.max(0, Math.round(((totalAllowance - quota.credits) / totalAllowance) * 100)))
      : 0
  const checkoutLive = isConfigured()

  const planActive = !!quota && quota.plan !== "free"
  const activePlan = planActive && quota ? (quota.plan as SubPlanId) : null
  const endsAt = quota?.planEndsAt ?? null

  /* Per-account strikethrough price. Read separately so the page still renders
     before migration 0010 lands. Applied server-side in createCheckout too. */
  let discountPercent = 0
  if (user) {
    try {
      const { data } = await supabase.from("profiles").select("discount_percent").eq("id", user.id).single()
      discountPercent = Math.min(100, Math.max(0, Math.round(Number((data as { discount_percent?: number } | null)?.discount_percent ?? 0) || 0)))
    } catch {}
  }

  /* The IDR price a logged-in buyer sees: a prorated difference when upgrading
     mid-month, else the list price, with the account discount applied last.
     Null means "show the public listed price" (Free plan, logged out, active). */
  type CardPrice = { amount: number; strike?: number; note?: string }
  function cardPrice(planId: SubPlanId | undefined): CardPrice | null {
    if (!planId || usd || !user || !checkoutLive || activePlan === planId) return null
    if (activePlan && activePlan !== "pro" && planId === "pro") {
      return {
        amount: discountPrice(prorataCharge("plus", "pro", endsAt!), discountPercent),
        strike: PLAN_PRICE.pro,
        note: `Upgrade dari Plus · sisa ${daysLeft(endsAt!)} hari, hanya bayar selisih`,
      }
    }
    const base = PLAN_PRICE[planId]
    const amount = discountPrice(base, discountPercent)
    return discountPercent > 0 ? { amount, strike: base, note: `Diskon akun ${discountPercent}%` } : { amount }
  }

  return (
    <main className="iq-lp iq-pr">
      <nav className="iq-lp__nav">
        <Link className="iq-lp__wordmark" href="/">
          Sloe
        </Link>
        <div className="iq-lp__navlinks">
          <Link href="/#features">Fitur</Link>
          <Link href="/pricing">Harga</Link>
          <Link href="/#reviews">Ulasan</Link>
        </div>
        <div className="iq-lp__navactions">
          {user ? (
            <Link className="iq-btn iq-btn--primary iq-btn--sm" href="/dashboard">
              Buka dashboard
            </Link>
          ) : (
            <>
              <Link className="iq-lp__login" href="/login">
                Masuk
              </Link>
              <Link className="iq-btn iq-btn--primary iq-btn--sm" href="/login?mode=signup">
                Daftar gratis
              </Link>
            </>
          )}
        </div>
      </nav>

      <div className="iq-lp__wrap">
        {justPaid && user && (
          <div className="iq-callout" style={csx("margin:18px 0 0;background:var(--green-15);border-color:var(--green-40)")}>
            <div>
              <b className="row" style={csx("gap:6px")}>
                <Icon name="ic-check" className="ic ic-18" />
                {planActive ? "Pembayaran diterima" : "Memeriksa pembayaranmu"}
              </b>
              <p className="mt-2">
                {planActive
                  ? `Paket ${quota!.plan.toUpperCase()} aktif dengan ${planCredits(quota!.plan)} aksi AI bulan ini.`
                  : "Midtrans masih mengonfirmasi pembayaranmu. Muat ulang halaman ini sebentar lagi. Paket aktif sendiri begitu pembayaran masuk."}
              </p>
            </div>
          </div>
        )}
        <section className="iq-pr__hero">
          <div>
            <p className="iq-lp__eyebrow">Paket</p>
            <h1 className="iq-lp__title">Bayar hanya di bulan saat kamu melamar paling banyak</h1>
            <p className="iq-lp__sub">
              Semua paket memakai tracker yang sama. Yang berbeda hanya berapa banyak bantuan AI yang bisa kamu pakai,
              dan berapa grup yang bisa kamu jalankan bersama teman.
            </p>
            <p className="iq-lp__fineprint">
              {usd
                ? "Harga dalam dolar AS. Per bulan, tanpa perpanjangan otomatis."
                : "Harga dalam rupiah. Per bulan, tanpa perpanjangan otomatis."}
            </p>
            <div className="row" style={csx("gap:8px;margin:10px 0 4px;align-items:center")}>
              <span className="muted" style={csx("font-size:12px")}>Mata uang</span>
              <Link
                href="/pricing?currency=IDR"
                className={"iq-btn iq-btn--sm " + (usd ? "iq-btn--ghost" : "iq-btn--primary")}
                aria-current={usd ? undefined : "page"}
              >
                IDR
              </Link>
              <Link
                href="/pricing?currency=USD"
                className={"iq-btn iq-btn--sm " + (usd ? "iq-btn--primary" : "iq-btn--ghost")}
                aria-current={usd ? "page" : undefined}
              >
                USD
              </Link>
            </div>
            {quota && (
              <div className="iq-pr__meter">
                <div className="iq-pr__meter-head">
                  <span className="iq-pr__meter-label">
                    Sisa aksi AI · {quota.plan === "free" ? "Free" : quota.plan === "plus" ? "Plus" : "Pro"}
                  </span>
                  <span className="iq-pr__meter-num">
                    {quota.credits} / {totalAllowance}
                  </span>
                </div>
                <div className="iq-pr__meter-bar">
                  <i style={{ width: usedPct + "%" }} />
                </div>
              </div>
            )}
          </div>
          <div className="iq-pr__heroart">
            <Mascot src="/welcomee.png" fluid priority className="iq-pr__heroimg" />
          </div>
        </section>

        <section className="iq-pr__plans" aria-label="Plans">
          {PLANS.map((p) => (
            <div key={p.name} className={"iq-pr__plan" + (p.featured ? " iq-pr__plan--featured" : "")}>
              <div className="iq-pr__plan-head">
                <h2>{p.name}</h2>
                {p.featured && <span className="iq-pr__tag">Paling dipilih</span>}
              </div>
              {(() => {
                const cp = cardPrice(p.planId)
                return (
                  <>
                    <div className="iq-pr__price">
                      {cp?.strike ? <span className="iq-pr__was">{rupiah(cp.strike)}</span> : null}
                      <span className="iq-pr__amount">{cp ? rupiah(cp.amount) : usd ? p.usd : p.idr}</span>
                      <span className="iq-pr__cadence">{p.cadence}</span>
                    </div>
                    {cp?.note && <p className="iq-pr__pricenote">{cp.note}</p>}
                  </>
                )
              })()}
              <p className="iq-pr__blurb">{p.blurb}</p>
              {p.name === "Free" ? (
                <Link className={"iq-btn " + (p.featured ? "iq-btn--primary" : "iq-btn--ghost")} href={p.href}>
                  {p.cta}
                </Link>
              ) : usd ? (
                p.planId && polarLive && user ? (
                  activePlan === p.planId ? (
                    <span className="iq-btn iq-btn--ghost" aria-disabled="true">
                      Aktif{endsAt ? ` s/d ${fmtDate(endsAt)}` : ""}
                    </span>
                  ) : activePlan ? (
                    <span className="iq-btn iq-btn--ghost" aria-disabled="true">
                      Menunggu periode berakhir
                    </span>
                  ) : (
                    <UpgradeButton plan={p.planId} label={p.cta} featured={p.featured} provider="polar" />
                  )
                ) : user ? (
                  <span className="iq-btn iq-btn--ghost" aria-disabled="true">
                    Pembayaran kartu segera dibuka
                  </span>
                ) : (
                  <Link className={"iq-btn " + (p.featured ? "iq-btn--primary" : "iq-btn--ghost")} href="/login?mode=signup">
                    Daftar untuk bayar dengan kartu
                  </Link>
                )
              ) : !user || !checkoutLive ? (
                <Link className={"iq-btn " + (p.featured ? "iq-btn--primary" : "iq-btn--ghost")} href={p.href}>
                  {p.cta}
                </Link>
              ) : activePlan === p.planId ? (
                <span className="iq-btn iq-btn--ghost" aria-disabled="true">
                  Aktif{endsAt ? ` s/d ${fmtDate(endsAt)}` : ""}
                </span>
              ) : activePlan === "pro" ? (
                <span className="iq-btn iq-btn--ghost" aria-disabled="true">Paket lebih rendah</span>
              ) : (
                <UpgradeButton
                  plan={p.planId ?? "plus"}
                  label={activePlan === "plus" && p.planId === "pro" ? "Upgrade ke Pro" : p.cta}
                  featured={p.featured}
                />
              )}
              <ul className="iq-pr__list">
                {p.features.map((f) => (
                  <li key={f}>
                    <Icon name="ic-check" className="ic ic-16" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="iq-pr__topup mb-4" aria-label="Top-up">
          <div className="row" style={csx("gap:12px;align-items:center;flex-wrap:wrap")}>
            <div style={csx("flex:1;min-width:220px")}>
              <h3 style={csx("margin:0")}>Top-up 10 aksi AI</h3>
              <p className="muted" style={csx("margin:4px 0 0;font-size:13px")}>
                Tambah 10 aksi AI seharga {usd ? PLAN_PRICE_USD_TEXT.topup : "Rp10.000"}. Saldonya tidak hangus di akhir bulan dan
                tidak mengubah paketmu.
              </p>
            </div>
            {usd ? (
              polarLive && user ? (
                <UpgradeButton plan="topup" label="Top-up 10 aksi" provider="polar" />
              ) : user ? (
                <span className="iq-btn iq-btn--ghost" aria-disabled="true">
                  Pembayaran kartu segera dibuka
                </span>
              ) : (
                <Link className="iq-btn iq-btn--ghost" href="/login?mode=signup">
                  Daftar untuk bayar dengan kartu
                </Link>
              )
            ) : user && checkoutLive ? (
              <UpgradeButton plan="topup" label="Top-up 10 aksi" />
            ) : (
              <Link className="iq-btn iq-btn--ghost" href="/login?mode=signup">
                Mulai dari Free
              </Link>
            )}
          </div>
        </section>

        <section className="iq-pr__topup mb-4" aria-label="Kode promo">
          <PromoCodeForm loggedIn={!!user} initialCode={promoCode} />
        </section>

        <p className="iq-pr__note">
          {usd
            ? "Pesanan dalam dolar AS diproses oleh Polar sebagai Merchant of Record, termasuk pajak, kuitansi, dan refund. Menerima kartu, Apple Pay, dan Google Pay. Pertanyaan tagihan atau refund: support@sloe.my.id."
            : checkoutLive
              ? `Bayar dengan ${payText}. Paket aktif begitu pembayaran masuk, dan masa satu bulan dihitung dari saat itu. Pertanyaan tagihan atau refund: support@sloe.my.id.`
              : "Pembayaran rupiah segera dibuka. Mulai dari Free dulu, akunmu tetap tersimpan saat paket berbayar dibuka."}
        </p>
        <p className="iq-lp__fineprint">
          Prabayar, tanpa perpanjangan otomatis ·{" "}
          <Link href="/refund">Kebijakan refund</Link> · <Link href="/terms">Syarat layanan</Link>
        </p>

        <section className="iq-lp__sec" id="questions">
          <div className="iq-lp__sechead">
            <h2 className="iq-lp__h2">Pertanyaan sebelum membayar</h2>
          </div>
          <div className="iq-pr__faq">
            {questions(payText).map((q) => (
              <div key={q.q} className="iq-pr__faqitem">
                <h3>{q.q}</h3>
                <p>{q.a}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="iq-lp__foot">
          Sloe · <Link href="/">Beranda</Link> · <Link href="/pricing">Harga</Link> · <Link href="/terms">Syarat</Link> ·{" "}
          <Link href="/privacy">Privasi</Link> · <Link href="/refund">Refund</Link> ·{" "}
          <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>
        </div>
      </div>
    </main>
  )
}
