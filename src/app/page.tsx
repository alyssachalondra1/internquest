import Link from "next/link"
import { MascotLottie } from "@/components/MascotLottie"
import { Icon } from "@/components/Icons"
import { TestimonialForm } from "@/components/TestimonialForm"
import { createClient } from "@/lib/supabase/server"
import { getPublicTestimonials, getPublicUserCount, MIN_PUBLIC_USER_COUNT } from "@/lib/public-data"
import { csx } from "@/lib/csx"

export const metadata = {
  title: "Sloe · Semua lamaran kerjamu di satu tempat",
  description:
    "Screenshot poster lowongan, Sloe yang mencatat perusahaan, posisi, dan tanggal tutupnya. Pengingat deadline, skor kecocokan CV, dan draf surat lamaran. Gratis untuk mulai.",
}

/* Tiga hal yang dikerjakan Sloe, masing-masing bagian nyata dari proses melamar. */
const GROUPS = [
  {
    icon: "ic-upload",
    t: "Simpan lowongan sekali tempel",
    d: "Tempel link, poster, atau screenshot lowongan. Sloe membaca nama perusahaan, posisi, dan tanggal tutupnya, jadi kamu tidak perlu mengetik ulang.",
    meta: "Link · poster · screenshot",
  },
  {
    icon: "ic-list",
    t: "Semua lamaran terlihat sekaligus",
    d: "Setiap lamaran punya status, deadline, dan skor kecocokan dengan CV-mu. Kamu langsung tahu mana yang masih jalan dan mana yang sudah senyap.",
    meta: "Daftar · status · skor CV",
  },
  {
    icon: "ic-ai",
    t: "Draf surat sudah siap",
    d: "Sloe menyusun draf surat lamaran dan email ke HR dari CV-mu dan isi lowongannya, lalu checklist mengingatkan apa yang masih kurang sebelum kamu kirim.",
    meta: "Draf · checklist",
  },
]

const STEPS = [
  { t: "Tambah lowongan", d: "Tempel link atau screenshot. Sisanya Sloe isi." },
  { t: "Pasang tanggal tutup", d: "Satu tanggal, satu pengingat yang tidak terlewat." },
  { t: "Kirim lamaran", d: "Cek checklist dan skor CV, lalu kirim." },
]

/* Jawaban untuk keberatan yang paling sering muncul sebelum orang mendaftar:
   data CV disimpan di mana, bisa dihapus atau tidak, dan bagaimana kalau tidak
   cocok. Isinya harus selalu sama dengan /privacy dan /refund. */
const TRUST = [
  {
    icon: "ic-lock",
    t: "Datamu milikmu",
    d: "CV dan daftar lamaranmu hanya bisa dibuka dari akunmu, dikirim lewat koneksi terenkripsi. Kami tidak menjual datamu dan tidak memakainya untuk iklan.",
    href: "/privacy",
    link: "Baca kebijakan privasi",
  },
  {
    icon: "ic-close",
    t: "Hapus kapan saja",
    d: "Akun bisa dihapus sendiri dari Settings. Profil, CV, lamaran, dan riwayat AI ikut terhapus permanen.",
    href: "/privacy",
    link: "Cara penghapusan data",
  },
  {
    icon: "ic-check",
    t: "Gratis dulu, bayar kalau perlu",
    d: "Paket gratis tidak butuh kartu. Paket berbayar tidak diperpanjang otomatis, dan bisa direfund dalam 14 hari selama aksi AI yang terpakai masih di bawah 10.",
    href: "/refund",
    link: "Lihat kebijakan refund",
  },
]

/* Isi pratinjau daftar lamaran di hero. Semua perusahaan, posisi, tempat, dan
   tanggal di sini dikarang: brief 25 Nov 2026 melarang lowongan asli di halaman
   publik. Campuran jenis kerja, karena Sloe bukan aplikasi khusus magang. */
const DUMMY = {
  head: { title: "Lamaran", meta: "3 aktif · 1 tutup minggu ini" },
  rows: [
    {
      company: "Kiranawala Studio",
      role: "Social Media Specialist",
      meta: "Bandung · Hybrid · Penuh waktu",
      pct: 25,
      status: "Draf",
      tone: "iq-lp__prow-status--warn",
    },
    {
      company: "Arunika Labs",
      role: "Data Analyst Intern",
      meta: "Jakarta · On-site · 6 bulan",
      pct: 75,
      status: "Terkirim",
      tone: "iq-lp__prow-status--accent",
    },
    {
      company: "Bayu Ventures",
      role: "Product Associate",
      meta: "Remote · Kontrak",
      pct: 0,
      status: "Disimpan",
      tone: "iq-lp__prow-status--quiet",
    },
  ],
  foot: { left: "Baru saja disinkronkan", right: "Urut tanggal tutup" },
}

function Stars({ n }: { n: number }) {
  const r = Math.max(0, Math.min(5, Math.round(n)))
  return (
    <span className="iq-stars-row" aria-label={r + " dari 5"}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="ic-star" className={"ic ic-16" + (i <= r ? " ic--fill" : "")} />
      ))}
    </span>
  )
}

export default async function Landing() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Public lists are cached and shared between visitors (see lib/public-data).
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

  return (
    <main className="iq-lp">
      <div className="iq-lp__panel">
        <nav className="iq-lp__nav">
          <Link className="iq-lp__wordmark" href="/">
            Sloe
          </Link>
          <div className="iq-lp__navlinks">
            <a href="#features">Fitur</a>
            <Link href="/pricing">Harga</Link>
            <a href="#reviews">Ulasan</a>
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

        <div className="iq-lp__hero">
          <div className="iq-lp__herotext">
            <p className="iq-lp__eyebrow">Untuk pencari kerja, fresh graduate, dan mahasiswa</p>
            <h1 className="iq-lp__title">
              Semua lamaran, deadline, dan draf surat di{" "}
              <span className="iq-lp__inline">
                <Icon name="ic-pin" className="ic ic-20" />
                satu tempat
              </span>
            </h1>
            <p className="iq-lp__sub">
              Screenshot poster lowongan, Sloe yang mencatat. Posisi, perusahaan, dan tanggal tutupnya masuk ke satu daftar
              yang rapi, lengkap dengan pengingat sebelum deadline lewat.
            </p>
            <div className="iq-lp__cta">
              <Link className="iq-btn iq-btn--primary" href={user ? "/dashboard" : "/login?mode=signup"}>
                {user ? "Buka dashboard" : "Buat akun gratis"}
              </Link>
              <a className="iq-btn iq-btn--ghost" href="#features">
                Lihat cara kerjanya
              </a>
            </div>
            {userCount !== null && (
              <p className="iq-lp__usercount">
                <span className="iq-lp__livedot" aria-hidden="true" />
                <b>{userCount.toLocaleString("id-ID")}</b>
                <span>orang sudah menyimpan lamarannya di Sloe</span>
              </p>
            )}
            <p className="iq-lp__fineprint">Gratis untuk mulai · 3 aksi AI per hari · Tanpa kartu</p>
          </div>

          <div className="iq-lp__desk">
            <MascotLottie
              src="/sloth-beanbag.json"
              fallback="/mascot-hero.png"
              fluid
              ratio={1.35}
              size={620}
              loop
              className="iq-lp__sceneimg"
            />
          </div>

          {/* Pratinjau daftar lamaran: baris lowongan + status, isinya data
              dummy. Tombol tidak ada di sini, jadi tidak ada aksi mati. */}
          <div className="iq-lp__previewwrap">
            <div className="iq-lp__preview">
              <div className="iq-lp__preview-head">
                <span>{DUMMY.head.title}</span>
                <span className="iq-lp__mono">{DUMMY.head.meta}</span>
              </div>
              {DUMMY.rows.map((r) => (
                <div key={r.company} className="iq-lp__prow">
                  <span className="iq-lp__plogo" aria-hidden="true">
                    {r.company
                      .split(" ")
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <div>
                    <div className="iq-lp__prow-role">{r.role}</div>
                    <div className="iq-lp__prow-company">
                      {r.company} · {r.meta}
                    </div>
                    <div className="iq-lp__prow-bar">
                      <i style={csx("width:" + r.pct + "%")} />
                    </div>
                  </div>
                  <span className={"iq-lp__prow-status " + r.tone}>{r.status}</span>
                </div>
              ))}
              <div className="iq-lp__preview-foot">
                <span>{DUMMY.foot.left}</span>
                <span>{DUMMY.foot.right}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="iq-lp__wrap">
        <div className="iq-lp__stats">
          <div className="iq-lp__stat iq-lp__stat--accent">
            <span className="iq-lp__statkicker">Paket gratis</span>
            <span className="iq-lp__statnum">3</span>
            <span className="iq-lp__statlabel">aksi AI per hari, gratis</span>
            <span className="iq-lp__statpill">Tanpa kartu</span>
          </div>
          {userCount === null ? (
            <div className="iq-lp__stat iq-lp__stat--quote">
              <span className="iq-lp__statkicker">Apa itu Sloe</span>
              <p className="iq-lp__statquote">
                Satu daftar yang tenang untuk lowongan, tanggal tutup, dan draf surat yang biasanya tercecer di lima tempat.
              </p>
            </div>
          ) : (
            <div className="iq-lp__stat iq-lp__stat--live">
              <span className="iq-lp__statkicker">Langsung dari database</span>
              <span className="iq-lp__statnum">{userCount.toLocaleString("id-ID")}</span>
              <span className="iq-lp__statlabel">orang punya akun Sloe saat ini</span>
              <span className="iq-lp__statpill">Dihitung, bukan perkiraan</span>
            </div>
          )}
          <div className="iq-lp__stat iq-lp__stat--tint">
            <span className="iq-lp__statkicker">Tiga langkah</span>
            <span className="iq-lp__statnum">3</span>
            <span className="iq-lp__statlabel">dari lowongan tersimpan sampai lamaran terkirim</span>
            <span className="iq-lp__statpill iq-lp__statpill--dark">Simpan · jadwal · kirim</span>
          </div>
        </div>

        <section className="iq-lp__sec" id="features">
          <div className="iq-lp__sechead">
            <h2 className="iq-lp__h2">Yang Sloe catat untukmu</h2>
            <p className="iq-lp__lead">
              Tiga hal yang biasanya tersebar di lima tempat: galeri HP, chat ke diri sendiri, kalender, folder email, dan
              draf surat yang belum selesai.
            </p>
          </div>
          <div className="iq-lp__groups">
            {GROUPS.map((g) => (
              <div key={g.t} className="iq-lp__group">
                <div className="iq-lp__group-top">
                  <Icon name={g.icon} className="ic ic-18" />
                </div>
                <h3>{g.t}</h3>
                <p>{g.d}</p>
                <div className="iq-lp__group-meta">{g.meta}</div>
              </div>
            ))}
          </div>
          <div className="iq-lp__steps">
            {STEPS.map((s, i) => (
              <div key={s.t} className="iq-lp__step">
                <div className="iq-lp__num iq-lp__mono">{i + 1}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="iq-lp__sec" id="trust">
          <div className="iq-lp__sechead">
            <h2 className="iq-lp__h2">Datamu aman, keputusan tetap di tanganmu</h2>
            <p className="iq-lp__lead">Tiga pertanyaan yang paling sering ditanyakan sebelum orang mengunggah CV-nya.</p>
          </div>
          <div className="iq-lp__groups">
            {TRUST.map((g) => (
              <div key={g.t} className="iq-lp__group">
                <div className="iq-lp__group-top">
                  <Icon name={g.icon} className="ic ic-18" />
                </div>
                <h3>{g.t}</h3>
                <p>{g.d}</p>
                <Link className="iq-lp__group-meta" href={g.href}>
                  {g.link}
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="iq-lp__sec" id="reviews">
          <div className="iq-lp__sechead">
            <h2 className="iq-lp__h2">Kata mereka</h2>
            <p className="iq-lp__lead">Ulasan dari orang yang memakai Sloe selama mencari kerja.</p>
          </div>
          {list.length > 0 && (
            <div className="iq-tm__summary">
              <span className="iq-tm__avg iq-lp__mono">{avg.toFixed(1)}</span>
              <span className="iq-tm__avgstars">
                <Stars n={avg} />
              </span>
              <span className="muted">{list.length} ulasan</span>
            </div>
          )}
          {list.length > 0 ? (
            <div className="iq-tm__grid">
              {list.map((t) => (
                <div key={t.id} className="iq-tm__card">
                  <div className="iq-tm__stars">
                    <Stars n={t.rating} />
                  </div>
                  <p className="iq-tm__body">{t.body}</p>
                  <div className="iq-tm__by">— {t.display_name}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="iq-lp__lead" style={csx("margin-bottom:22px")}>
              Belum ada ulasan. Jadilah yang pertama menceritakan pengalamanmu.
            </p>
          )}
          <div className="iq-tm__formwrap iq-lp__formrow">
            <TestimonialForm loggedIn={!!user} defaultName={myName} existing={myTestimonial} />
            <p className="iq-lp__tmnote">
              Ulasan tampil untuk umum. Hanya nama pena yang kamu pilih yang muncul di samping tulisanmu, dan ulasanmu bisa
              diubah kapan saja.
            </p>
          </div>
        </section>

        <section className="iq-lp__cta-band">
          <div className="iq-lp__cta-bandtext">
            <h2>Mulai dari lowongan yang sudah kamu simpan</h2>
            <p>Bawa screenshot, link, dan catatanmu. Sloe merapikannya jadi daftar yang bisa langsung kamu kerjakan.</p>
            <div className="iq-lp__cta">
              <Link className="iq-btn iq-btn--primary" href={user ? "/dashboard" : "/login?mode=signup"}>
                {user ? "Buka dashboard" : "Buat akun gratis"}
              </Link>
              <Link className="iq-btn iq-btn--ghost iq-lp__bandghost" href="/pricing">
                Lihat paket
              </Link>
            </div>
          </div>
          <div className="iq-lp__note iq-lp__note--band">
            <span className="iq-lp__note-num">3</span>
            <span className="iq-lp__note-label">aksi AI per hari, gratis</span>
          </div>
        </section>

        <div className="iq-lp__foot">
          Sloe · Untuk semua pencari kerja · <Link href="/pricing">Harga</Link> · <Link href="/terms">Syarat</Link> ·{" "}
          <Link href="/privacy">Privasi</Link> · <Link href="/refund">Refund</Link> ·{" "}
          <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>
        </div>
      </div>
    </main>
  )
}
