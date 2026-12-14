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
    "Sloe keeps every job application in one place: a poster screenshot becomes a tracked job, with deadline reminders, a CV match score and cover letter drafts. Free to start.",
  applicationName: "Sloe",
  openGraph: {
    type: "website",
    siteName: "Sloe",
    title: "Sloe \u00b7 Every job application in one place",
    description:
      "Screenshot a job poster and Sloe logs it. Deadline reminders, a CV match score and cover letter drafts. Free to start.",
    url: SITE_URL,
    locale: "en_US",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/og.png"],
    title: "Sloe \u00b7 Every job application in one place",
    description:
      "Screenshot a job poster and Sloe logs it. Deadline reminders, a CV match score and cover letter drafts.",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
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
