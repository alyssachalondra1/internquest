import type { Metadata } from "next"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { IconSprite } from "@/components/Icons"
import { AttributionCapture } from "@/components/AttributionCapture"
import { THEME_SCRIPT } from "@/lib/theme-script"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://sloe.my.id"

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Sloe",
    template: "%s \u00b7 Sloe",
  },
  description:
    "Sloe menyimpan semua lamaran kerjamu di satu tempat: screenshot poster jadi daftar lamaran, pengingat deadline, skor kecocokan CV, dan draf surat lamaran. Gratis untuk mulai.",
  applicationName: "Sloe",
  openGraph: {
    type: "website",
    siteName: "Sloe",
    title: "Sloe \u00b7 Semua lamaran kerjamu di satu tempat",
    description:
      "Screenshot poster lowongan, Sloe yang mencatat. Pengingat deadline, skor kecocokan CV, dan draf surat lamaran. Gratis untuk mulai.",
    url: SITE_URL,
    locale: "id_ID",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/og.png"],
    title: "Sloe \u00b7 Semua lamaran kerjamu di satu tempat",
    description:
      "Screenshot poster lowongan, Sloe yang mencatat. Pengingat deadline, skor kecocokan CV, dan draf surat lamaran.",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <IconSprite />
        {children}
        <AttributionCapture />
        <Analytics />
      </body>
    </html>
  )
}
