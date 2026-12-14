import Link from "next/link"
import { headers } from "next/headers"
import "../public.css"
import { Mascot } from "@/components/Mascot"
import { UpgradeButton } from "@/components/UpgradeButton"
import { PromoCodeForm } from "@/components/PromoCodeForm"
import { PublicMotion } from "@/components/public/PublicMotion"
import { PublicFooter, PublicNav } from "@/components/public/PublicChrome"
import { createClient } from "@/lib/supabase/server"
import { readQuota, planCredits } from "@/lib/quota"
import { isConfigured, paymentChannelLabels, paymentChannelsText } from "@/lib/midtrans"
import { syncUserPasses } from "@/lib/pass-settle"
import { PLAN_PRICE, PLAN_PRICE_USD_TEXT, prorataCharge, discountPrice, rupiah, fmtDate, daysLeft, type SubPlanId } from "@/lib/plans"
import { polarConfigured } from "@/lib/polar"
import { UGC_TIERS } from "@/lib/ugc"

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
  planId?: SubPlanId
}

/* Isi paket mengikuti lib/plans.ts, lib/quota.ts dan group_plan_limits (0004). */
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
      "Buat 2 grup, gabung sampai 10 grup",
      "Simpan 10 lowongan grup per hari",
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
      "Buat 10 grup, gabung sampai 30 grup",
      "Simpan lowongan grup tanpa batas",
      "Portfolio builder",
      "Surat lamaran dan email HR dari CV-mu",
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
      "Grup tanpa batas",
      "Simpan lowongan grup tanpa batas",
      "Portfolio builder",
      "Duluan mencoba fitur AI baru",
    ],
  },
]

const COMPARE: { k: string; free: string | boolean; plus: string | boolean; pro: string | boolean }[] = [
  { k: "Aksi AI", free: "3 per hari", plus: "100 per bulan", pro: "300 per bulan" },
  { k: "Baca poster dan screenshot", free: "3 per hari", plus: "Tanpa batas", pro: "Tanpa batas" },
  { k: "Grup yang bisa dibuat", free: "2", plus: "10", pro: "Tanpa batas" },
  { k: "Grup yang bisa diikuti", free: "10", plus: "30", pro: "Tanpa batas" },
  { k: "Simpan lowongan grup", free: "10 per hari", plus: "Tanpa batas", pro: "Tanpa batas" },
  { k: "Daftar lamaran, kalender, checklist", free: true, plus: true, pro: true },
  { k: "Skor kecocokan CV", free: true, plus: true, pro: true },
  { k: "Portfolio builder", free: false, plus: true, pro: true },
  { k: "Surat lamaran dan email HR", free: false, plus: true, pro: true },
  { k: "Duluan mencoba fitur AI baru", free: false, plus: false, pro: true },
]

function questions(payText: string) {
  return [
    {
      q: "Apa yang dihitung sebagai aksi AI?",
      a: "Semua yang dikerjakan Sloe dengan model AI: membaca poster atau screenshot, menilai kecocokan CV dengan lowongan, menyusun surat atau email, dan pencarian AI Job Finder. Membuka daftar lamaran dan mencentang checklist tidak memakai aksi.",
    },
    {
      q: "Bisa tetap di paket Free?",
      a: "Bisa. Free tetap punya tracker lengkap, kalender, dan checklist tanpa batas. Batasnya hanya pada aksi AI, yang terisi lagi setiap hari pukul 00.00 WIB.",
    },
    {
      q: "Cara bayarnya?",
      a: `Di Indonesia, bayar dengan ${payText}. Dari luar Indonesia, bayar dalam dolar AS dengan kartu, Apple Pay, atau Google Pay. Paket aktif begitu pembayaran masuk, dan masa satu bulan dihitung dari saat itu. Kamu juga bisa top-up aksi AI tanpa mengganti paket.`,
    },
    {
      q: "Apakah diperpanjang otomatis?",
      a: "Tidak. Setiap pembelian berlaku satu bulan dan tidak ada tagihan otomatis. Kalau masa paket habis, akunmu kembali ke Free dan semua datamu tetap ada.",
    },
    {
      q: "Sudah langganan, bisa beli lagi bulan ini?",
      a: "Paket yang sedang berjalan tidak bisa dibeli dua kali dalam bulan yang sama, supaya kamu tidak membayar dobel. Kamu bisa upgrade ke paket lebih tinggi kapan saja. Upgrade langsung aktif dan kamu hanya membayar selisih prorata untuk sisa bulan, tanpa mengubah tanggal berakhir.",
    },
    {
      q: "Ada cara dapat Plus tanpa bayar?",
      a: `Ada dua. Pakai kode promo di bawah, atau ikut kampanye kreator: posting soal Sloe dan tembus ${UGC_TIERS[0].minViews.toLocaleString("id-ID")} views untuk ${UGC_TIERS[0].reward}. Klaimnya dari menu Profile.`,
    },
    {
      q: "Bagaimana kalau tidak cocok?",
      a: "Ajukan refund dalam 14 hari selama aksi AI yang terpakai masih di bawah 10. Kirim email ke support@sloe.my.id dengan email akun dan nomor order.",
    },
  ]
}

function Cell({ v, hot }: { v: string | boolean; hot?: boolean }) {
  const cls = (hot ? "is-hot " : "") + (v === true ? "is-yes" : v === false ? "is-no" : "")
  return (
    <td className={cls.trim() || undefined}>
      {v === true ? <span aria-label="Ada">✓</span> : v === false ? <span aria-label="Tidak ada">–</span> : v}
    </td>
  )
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
  const payChips = paymentChannelLabels()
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

  function Cta({ p }: { p: Plan }) {
    const cls = "slp-btn slp-btn--full " + (p.featured ? "" : "slp-btn--white")
    const off = (text: string) => (
      <span className={"slp-btn slp-btn--full slp-btn--white"} aria-disabled="true">
        {text}
      </span>
    )
    if (p.name === "Free") {
      return (
        <Link className={cls} href={user ? "/dashboard" : p.href}>
          {user ? "Buka dashboard" : p.cta}
        </Link>
      )
    }
    if (usd) {
      if (p.planId && polarLive && user) {
        if (activePlan === p.planId) return off(`Aktif${endsAt ? ` s/d ${fmtDate(endsAt)}` : ""}`)
        if (activePlan) return off("Menunggu periode berakhir")
        return (
          <div className="slp-checkout">
            <UpgradeButton plan={p.planId} label={p.cta} featured={p.featured} provider="polar" />
          </div>
        )
      }
      if (user) return off("Pembayaran kartu segera dibuka")
      return (
        <Link className={cls} href="/login?mode=signup">
          Daftar untuk bayar dengan kartu
        </Link>
      )
    }
    if (!user || !checkoutLive) {
      return (
        <Link className={cls} href={p.href}>
          {p.cta}
        </Link>
      )
    }
    if (activePlan === p.planId) return off(`Aktif${endsAt ? ` s/d ${fmtDate(endsAt)}` : ""}`)
    if (activePlan === "pro") return off("Paket lebih rendah")
    return (
      <div className="slp-checkout">
        <UpgradeButton
          plan={p.planId ?? "plus"}
          label={activePlan === "plus" && p.planId === "pro" ? "Upgrade ke Pro" : p.cta}
          featured={p.featured}
        />
      </div>
    )
  }

  return (
    <main className="slp" id="slp-pricing">
      <PublicMotion rootId="slp-pricing" />

      <header className="slp-hero" data-bg="#ffe9f7" data-bg-dark="#1c1229">
        <div className="slp-wrap">
          <PublicNav loggedIn={!!user} current="pricing" />
          <div className="slp-hgrid slp-hgrid--price">
            <div data-rv>
              <span className="slp-tag">Paket</span>
              <h1>Bayar hanya di bulan saat kamu melamar paling banyak.</h1>
              <p className="slp-hero__sub">
                Semua paket memakai tracker yang sama. Yang berbeda hanya berapa banyak bantuan AI yang bisa kamu pakai, dan
                berapa grup yang bisa kamu jalankan bersama teman.
              </p>
              <p className="slp-note">
                {usd
                  ? "Harga dalam dolar AS. Per bulan, tanpa perpanjangan otomatis."
                  : "Harga dalam rupiah. Per bulan, tanpa perpanjangan otomatis."}
              </p>
              <div className="slp-cur" role="group" aria-label="Mata uang">
                <Link href="/pricing?currency=IDR" aria-current={usd ? undefined : "page"}>
                  IDR
                </Link>
                <Link href="/pricing?currency=USD" aria-current={usd ? "page" : undefined}>
                  USD
                </Link>
              </div>
              {quota && (
                <div className="slp-meter">
                  <div className="slp-meter__head">
                    <span>Sisa aksi AI · {quota.plan === "free" ? "Free" : quota.plan === "plus" ? "Plus" : "Pro"}</span>
                    <span>
                      {quota.credits} / {totalAllowance}
                    </span>
                  </div>
                  <div className="slp-meter__bar">
                    <i style={{ width: usedPct + "%" }} />
                  </div>
                </div>
              )}
            </div>
            <div data-rv>
              <div className="slp-hero__momo">
                <Mascot src="/mascot-success.png" fluid priority alt="Momo melambai" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="slp-sec" id="paket" data-bg="#fff6e8" data-bg-dark="#1d1426">
        <div className="slp-wrap">
          {justPaid && user && (
            <div className="slp-paid" role="status">
              <b>{planActive ? "Pembayaran diterima. " : "Memeriksa pembayaranmu. "}</b>
              {planActive
                ? `Paket ${quota!.plan.toUpperCase()} aktif dengan ${planCredits(quota!.plan)} aksi AI bulan ini.`
                : "Midtrans masih mengonfirmasi pembayaranmu. Muat ulang halaman ini sebentar lagi. Paket aktif sendiri begitu pembayaran masuk."}
            </div>
          )}
          <div className="slp-plans">
            {PLANS.map((p) => {
              const cp = cardPrice(p.planId)
              return (
                <article key={p.name} className={"slp-plan" + (p.featured ? " slp-plan--hot" : "")} data-rv>
                  {p.featured && <span className="slp-plan__pill">Paling dipilih</span>}
                  <h3>{p.name}</h3>
                  <p className="slp-plan__for">{p.blurb}</p>
                  <div className="slp-price">
                    {cp?.strike ? <s>{rupiah(cp.strike)}</s> : null}
                    {cp ? rupiah(cp.amount) : usd ? p.usd : p.idr}
                    <small>{p.cadence}</small>
                  </div>
                  {cp?.note && <p className="slp-plan__pnote">{cp.note}</p>}
                  <ul>
                    {p.features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                  <div className="slp-plan__cta">
                    <Cta p={p} />
                  </div>
                </article>
              )
            })}
          </div>

          <div className="slp-topup" data-rv>
            <div>
              <h3>Butuh aksi AI tambahan?</h3>
              <p>Top-up 10 aksi AI. Saldonya tidak hangus di akhir bulan dan tidak mengubah paketmu.</p>
            </div>
            <div className="slp-topup__right">
              <span className="slp-topup__price">{usd ? PLAN_PRICE_USD_TEXT.topup : "Rp10.000"}</span>
              {usd ? (
                polarLive && user ? (
                  <div className="slp-checkout">
                    <UpgradeButton plan="topup" label="Top-up 10 aksi" provider="polar" />
                  </div>
                ) : user ? (
                  <span className="slp-btn slp-btn--tint" aria-disabled="true">
                    Pembayaran kartu segera dibuka
                  </span>
                ) : (
                  <Link className="slp-btn slp-btn--tint" href="/login?mode=signup">
                    Daftar untuk bayar dengan kartu
                  </Link>
                )
              ) : user && checkoutLive ? (
                <div className="slp-checkout">
                  <UpgradeButton plan="topup" label="Top-up 10 aksi" />
                </div>
              ) : (
                <Link className="slp-btn slp-btn--tint" href="/login?mode=signup">
                  Mulai dari Free
                </Link>
              )}
            </div>
          </div>

          <div className="slp-topup slp-promo" data-rv>
            <PromoCodeForm loggedIn={!!user} initialCode={promoCode} />
          </div>

          <p className="slp-legal">
            {usd
              ? "Pesanan dalam dolar AS diproses oleh Polar sebagai Merchant of Record, termasuk pajak, kuitansi, dan refund. Menerima kartu, Apple Pay, dan Google Pay. "
              : checkoutLive
                ? `Bayar dengan ${payText}. Paket aktif begitu pembayaran masuk, dan masa satu bulan dihitung dari saat itu. `
                : "Pembayaran rupiah segera dibuka. Mulai dari Free dulu, akunmu tetap tersimpan saat paket berbayar dibuka. "}
            Pertanyaan tagihan atau refund: <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>. Prabayar, tanpa
            perpanjangan otomatis. <Link href="/refund">Kebijakan refund</Link> · <Link href="/terms">Syarat layanan</Link>
          </p>
        </div>
      </section>

      <section className="slp-sec" data-bg="#f3e6ff" data-bg-dark="#1b1430">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Bandingkan sekilas</h2>
            <p>Tracker-nya sama di semua paket. Yang bertambah hanya batasnya.</p>
          </div>
          <div className="slp-cmp" data-rv>
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Fitur</span>
                  </th>
                  <th scope="col">Free</th>
                  <th scope="col" className="is-hot">
                    Plus
                  </th>
                  <th scope="col">Pro</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.k}>
                    <td>{r.k}</td>
                    <Cell v={r.free} />
                    <Cell v={r.plus} hot />
                    <Cell v={r.pro} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="slp-sec" data-bg="#e6f1ff" data-bg-dark="#131a2c">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Cara bayar</h2>
            <p>Paket aktif begitu pembayaran masuk, dan satu bulannya dihitung dari saat itu.</p>
          </div>
          <div className="slp-pay">
            <div className="slp-box" data-rv>
              <h3>Di Indonesia</h3>
              <p>Bayar dalam rupiah lewat Midtrans, dengan metode yang sudah biasa kamu pakai.</p>
              <div className="slp-chips">
                {payChips.map((c) => (
                  <span key={c} className="slp-chip">
                    {c}
                  </span>
                ))}
              </div>
            </div>
            <div className="slp-box" data-rv>
              <h3>Dari luar Indonesia</h3>
              <p>Bayar dalam dolar AS. Polar mengurus pajak, kuitansi, dan refund.</p>
              <div className="slp-chips">
                <span className="slp-chip">Kartu</span>
                <span className="slp-chip">Apple Pay</span>
                <span className="slp-chip">Google Pay</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="slp-sec" data-bg="#fff4cf" data-bg-dark="#221a16">
        <div className="slp-wrap slp-split">
          <div data-rv>
            <span className="slp-tag">Kampanye kreator</span>
            <h2>Belum mau bayar? Posting soal Sloe.</h2>
            <p>
              Bikin video, foto, atau thread jujur soal pakai Sloe. Tembus {UGC_TIERS[0].minViews.toLocaleString("id-ID")} views
              dan klaim {UGC_TIERS[0].reward} dari menu Profile. Sampai {UGC_TIERS[UGC_TIERS.length - 1].reward} untuk{" "}
              {UGC_TIERS[UGC_TIERS.length - 1].minViews.toLocaleString("id-ID")} views.
            </p>
            <Link className="slp-btn" href="/#kampanye">
              Lihat aturan kampanye
            </Link>
          </div>
          <div data-rv>
            <div className="slp-campaign__art">
              <Mascot src="/mascot-quest.png" fluid alt="" />
            </div>
          </div>
        </div>
      </section>

      <section className="slp-sec" id="faq" data-bg="#e8f9ee" data-bg-dark="#13221b">
        <div className="slp-wrap slp-fgrid">
          <div data-rv>
            <h2>Pertanyaan sebelum membayar</h2>
            <div className="slp-fgrid__momo">
              <Mascot src="/mascot-insight.png" fluid alt="" />
            </div>
          </div>
          <div className="slp-qa">
            {questions(payText).map((q, i) => (
              <details key={q.q} open={i === 0} data-rv>
                <summary>{q.q}</summary>
                <p>{q.a}</p>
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
          <h2>Mulai gratis. Upgrade saat perlu.</h2>
          <p>Free tidak butuh kartu. Momo sudah menyisakan tempat di beanbag untukmu.</p>
          <div className="slp-ends">
            <Link className="slp-btn" href={user ? "/dashboard" : "/login?mode=signup"}>
              {user ? "Buka dashboard" : "Mulai gratis"}
            </Link>
            <Link className="slp-btn slp-btn--tint" href="/">
              Kembali ke beranda
            </Link>
          </div>
        </div>
        <PublicFooter />
      </div>
    </main>
  )
}
