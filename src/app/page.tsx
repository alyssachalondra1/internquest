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
import { UGC_TIERS } from "@/lib/ugc"
import { PLAN_PRICE_TEXT } from "@/lib/plans"

export const metadata = {
  title: "Sloe · Menangkan cari kerja, sambil rebahan",
  description:
    "Screenshot poster lowongan, Sloe yang mencatat perusahaan, posisi, dan tanggal tutupnya. Pengingat deadline, skor kecocokan CV, draf surat lamaran, dan grup loker per fakultas. Gratis untuk mulai.",
}

/* Tiga langkah satu lamaran. Angka XP mengikuti src/app/actions/internships.ts:
   tambah lowongan +10 XP, status Terkirim +25 XP. Memasang tanggal tidak memberi XP. */
const RUN = [
  { t: "Tambah", d: "Tempel link, poster, atau screenshot lowongan. Sloe mengisi perusahaan, posisi, dan tanggal tutupnya.", xp: "+10 XP" },
  { t: "Pasang tanggal", d: "Satu tanggal tutup, satu pengingat di kalender. Lowongan yang hampir tutup muncul di dashboard.", xp: "Pengingat otomatis" },
  { t: "Kirim", d: "Cek checklist dan skor kecocokan CV, lalu kirim. Tandai Terkirim dan XP-nya masuk.", xp: "+25 XP" },
]

const FEATURES = [
  {
    art: "/mascot-auth-1.png",
    t: "Simpan lowongan sekali tempel",
    d: "Sloe membaca poster atau screenshot, jadi kamu tidak perlu mengetik ulang nama perusahaan dan tanggal tutupnya.",
    chip: "Link · poster · screenshot",
  },
  {
    art: "/mascot-ai.png",
    t: "Skor kecocokan CV",
    d: "Lihat seberapa nyambung CV-mu dengan tiap lowongan, lengkap dengan kata kunci yang masih kurang.",
    chip: "1 aksi AI per cek",
  },
  {
    art: "/mascot-quest.png",
    t: "Draf surat dan email HR",
    d: "Sloe menyusun draf surat lamaran dan email ke HR dari CV-mu dan isi lowongannya. Kamu tinggal merapikan.",
    chip: "Dari CV-mu sendiri",
  },
]

/* Lencana nyata dari src/lib/achievements.ts (nama sama dengan di aplikasi). */
const BADGES = [
  { art: "/icon-xp.png", t: "First Application", d: "Kirim lamaran pertamamu", lock: false },
  { art: "/icon-streak.png", t: "7 Day Streak", d: "Aktif 7 hari berturut-turut", lock: false },
  { art: "/mascot-streak.png", t: "Interview Star", d: "Sampai tahap wawancara", lock: false },
  { art: "/mascot-confirm.png", t: "Offer Getter", d: "Terus main untuk membukanya", lock: true },
]

/* Ringkasan paket. Harga dari lib/plans.ts, isi sama dengan /pricing. */
const PRICES = [
  {
    name: "Free",
    price: "Rp0",
    cadence: "selamanya",
    blurb: "Untuk lamaran-lamaran pertamamu.",
    features: ["3 aksi AI per hari", "3 baca poster per hari", "Tracker, kalender, checklist tanpa batas"],
    hot: false,
    href: (u: boolean) => (u ? "/dashboard" : "/login?mode=signup"),
    cta: (u: boolean) => (u ? "Buka dashboard" : "Mulai gratis"),
  },
  {
    name: "Plus",
    price: PLAN_PRICE_TEXT.plus,
    cadence: "per bulan",
    blurb: "Untuk bulan saat kamu melamar serius.",
    features: ["100 aksi AI per bulan", "Baca screenshot tanpa batas", "Surat lamaran, email HR, portfolio"],
    hot: true,
    href: (u: boolean) => (u ? "/pricing" : "/login?mode=signup&plan=plus"),
    cta: () => "Pilih Plus",
  },
  {
    name: "Pro",
    price: PLAN_PRICE_TEXT.pro,
    cadence: "per bulan",
    blurb: "Untuk pencarian penuh di beberapa bidang.",
    features: ["300 aksi AI per bulan", "Grup tanpa batas", "Duluan mencoba fitur AI baru"],
    hot: false,
    href: (u: boolean) => (u ? "/pricing" : "/login?mode=signup&plan=pro"),
    cta: () => "Pilih Pro",
  },
]

const TRUST = [
  {
    t: "Datamu milikmu",
    d: "CV dan daftar lamaranmu hanya bisa dibuka dari akunmu, lewat koneksi terenkripsi. Kami tidak menjual datamu dan tidak memakainya untuk iklan.",
    href: "/privacy",
    link: "Baca kebijakan privasi",
  },
  {
    t: "Hapus kapan saja",
    d: "Akun bisa dihapus sendiri dari Settings. Profil, CV, lamaran, dan riwayat AI ikut terhapus permanen.",
    href: "/privacy",
    link: "Cara penghapusan data",
  },
  {
    t: "Gratis dulu, bayar kalau perlu",
    d: "Paket gratis tidak butuh kartu. Paket berbayar tidak diperpanjang otomatis dan bisa direfund dalam 14 hari selama aksi AI yang terpakai masih di bawah 10.",
    href: "/refund",
    link: "Lihat kebijakan refund",
  },
]

const FAQ = [
  {
    q: "Siapa Momo?",
    a: "Pemandumu di Sloe. Kukang yang sangat santai, dengan rencana yang sangat rapi untuk membantumu dapat kerja.",
  },
  {
    q: "Sloe benar-benar gratis?",
    a: "Ya. Paket Free memberi 3 aksi AI dan 3 baca poster otomatis per hari, terisi lagi pukul 00.00 WIB. Daftar lamaran, kalender, dan checklist tidak dibatasi. Tidak perlu kartu.",
  },
  {
    q: "Apakah Sloe khusus magang?",
    a: "Tidak. Kamu bisa mencatat lowongan penuh waktu, paruh waktu, kontrak, remote, maupun magang.",
  },
  {
    q: "Bagaimana cara gabung grup loker?",
    a: "Masuk ke akunmu, buka menu Grup, lalu ketik kodenya, misalnya SLOEFT. Akun Free bisa menyimpan 10 lowongan grup ke tracker setiap hari.",
  },
  {
    q: "Apa bedanya Free, Plus, dan Pro?",
    a: "Tracker-nya sama. Plus (Rp19.900 per bulan) memberi 100 aksi AI dan Pro (Rp39.900 per bulan) memberi 300 aksi AI, plus batas grup yang lebih besar. Tanpa perpanjangan otomatis.",
  },
]

function Stars({ n }: { n: number }) {
  const r = Math.max(0, Math.min(5, Math.round(n)))
  return (
    <span className="slp-stars" aria-label={r + " dari 5 bintang"}>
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

  // Daftar publik di-cache dan dibagi antarpengunjung (lib/public-data).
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
              <span className="slp-tag">Cari kerja, sekarang pakai XP</span>
              <h1>Menangkan cari kerja. Sambil rebahan.</h1>
              <p className="slp-hero__sub">
                Simpan lowongan dari screenshot, pasang tanggal tutup, kirim lamaran, dan kumpulkan XP di tiap langkah. Momo
                yang mengurus bagian membosankannya. Gratis 3 aksi AI per hari, tanpa kartu.
              </p>
              <div className="slp-row">
                <Link className="slp-btn slp-btn--light" href={start}>
                  {user ? "Buka dashboard" : "Mulai gratis"}
                </Link>
                <a className="slp-btn slp-btn--soft" href="#momo">
                  Kenalan sama Momo
                </a>
              </div>
              {userCount !== null && (
                <p className="slp-proof">
                  <b>{userCount.toLocaleString("id-ID")}</b> orang sudah punya akun Sloe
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
            <h2>Satu lamaran, tiga langkah</h2>
            <p>Setiap lamaran adalah satu putaran pendek. Selesaikan langkahnya, kumpulkan XP-nya.</p>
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
            <h2>Yang Momo kerjakan untukmu</h2>
            <p>Hal-hal yang biasanya tersebar di galeri HP, chat ke diri sendiri, kalender, dan folder email.</p>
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
            <span className="slp-tag slp-tag--blue">Baru</span>
            <h2>Grup loker sejurusan, tinggal masukkan kode</h2>
            <p>
              Tim Sloe mengumpulkan lowongan entry level dari LinkedIn ke grup per fakultas. Bisa difilter per jurusan dan jenis
              perusahaan, lalu simpan yang cocok ke tracker-mu. Gabung gratis.
            </p>
            <p className="slp-note">Akun Free bisa menyimpan 10 lowongan grup ke tracker setiap hari.</p>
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
              <span className="slp-tag">Kampanye kreator</span>
              <h2 className="slp-h2big">
                Posting soal Sloe, dapat Premium gratis
              </h2>
              <ul className="slp-rules">
                <li>Bikin video, foto, atau thread jujur soal pakai Sloe di TikTok, Instagram, X, Threads, atau YouTube.</li>
                <li>Sebut atau tag Sloe di postinganmu, dan biarkan postingannya tetap publik.</li>
                <li>Begitu views-nya tembus target, klaim hadiahnya dari menu Profile.</li>
                <li>Naik tingkat? Klaim lagi, kamu dapat selisih harinya.</li>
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
                <b>{t.minViews >= 1000 ? t.minViews / 1000 + " rb" : t.minViews}</b>
                <small>views</small>
                <span>{t.reward}</span>
              </div>
            ))}
          </div>
          <div className="slp-row" data-rv>
            <Link className="slp-btn" href={claimHref}>
              {user ? "Klaim di Profile" : "Daftar, lalu klaim"}
            </Link>
            <span className="slp-note">Setiap klaim ditinjau tim Sloe dalam 1 sampai 2 hari kerja.</span>
          </div>
        </div>
      </section>

      <section className="slp-sec" data-bg="#e6f1ff" data-bg-dark="#151a2e">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Rak lencana</h2>
            <p>Kumpulkan semuanya. Iya, yang terakhir juga.</p>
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
            <span className="slp-tag slp-tag--blue">Pemandumu</span>
            <h2>Kenalan sama Momo</h2>
            <p>
              Momo adalah kukang yang sudah lama tinggal di kota. Berita soal susahnya cari kerja bikin dia gemas, jadi dia turun
              tangan. Otaknya tajam, tenaganya hemat, tidak ada gerakan yang terbuang. Dia membuat jalan pintas supaya kamu bisa
              menang tanpa banyak angkat jari.
            </p>
            <span className="slp-quote">Malas yang disengaja.</span>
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
            <h2>Datamu aman, keputusan tetap di tanganmu</h2>
            <p>Tiga pertanyaan yang paling sering muncul sebelum orang mengunggah CV-nya.</p>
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
            <h2>Paket yang bisa kamu pilih</h2>
            <p>Mulai gratis. Kalau lagi rajin melamar, naik ke Plus atau Pro untuk satu bulan saja, tanpa perpanjangan otomatis.</p>
          </div>
          <div className="slp-plans">
            {PRICES.map((p) => (
              <article key={p.name} className={"slp-plan slp-plan--mini" + (p.hot ? " slp-plan--hot" : "")} data-rv>
                {p.hot && <span className="slp-plan__pill">Paling dipilih</span>}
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
              Bandingkan semua fitur
            </Link>
            <span className="slp-note">Top-up 10 aksi AI Rp10.000 · bayar pakai GoPay atau virtual account</span>
          </div>
        </div>
      </section>

      <section className="slp-sec" id="ulasan" data-bg="#fff6e8" data-bg-dark="#1d1426">
        <div className="slp-wrap">
          <div className="slp-sh" data-rv>
            <h2>Kata mereka</h2>
            <p>Ulasan dari orang yang memakai Sloe selama mencari kerja.</p>
          </div>
          {list.length > 0 ? (
            <>
              <div className="slp-avg" data-rv>
                <b>{avg.toFixed(1)}</b>
                <Stars n={avg} />
                <span>{list.length} ulasan</span>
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
            <p className="slp-note">Belum ada ulasan. Jadilah yang pertama menceritakan pengalamanmu.</p>
          )}
          <div className="slp-formcard" data-rv>
            <TestimonialForm loggedIn={!!user} defaultName={myName} existing={myTestimonial} />
            <p className="slp-formcard__note">
              Ulasan tampil untuk umum. Hanya nama pena yang kamu pilih yang muncul, dan ulasanmu bisa diubah kapan saja.
            </p>
          </div>
        </div>
      </section>

      <section className="slp-sec" id="faq" data-bg="#e8f9ee" data-bg-dark="#13221b">
        <div className="slp-wrap slp-fgrid">
          <div data-rv>
            <h2>Pertanyaan yang sering muncul</h2>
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
          <h2>Lamaran pertamamu sudah menunggu.</h2>
          <p>Gratis untuk mulai. Momo sudah menyisakan tempat di beanbag untukmu.</p>
          <div className="slp-ends">
            <Link className="slp-btn" href={start}>
              {user ? "Buka dashboard" : "Mulai gratis"}
            </Link>
            <Link className="slp-btn slp-btn--tint" href="/pricing">
              Lihat paket
            </Link>
          </div>
        </div>
        <PublicFooter />
      </div>
    </main>
  )
}
