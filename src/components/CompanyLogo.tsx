"use client"

import { useState } from "react"
import { csx } from "@/lib/csx"

/* Company logo with Momo as the fallback.
   One request per company at most: Google's favicon service for the known or guessed
   domain. When it has nothing it still answers with a 16 px grey globe (status 200),
   so a tiny image counts as "no logo" too. A domain that failed is remembered for
   the rest of the visit, so lists do not ask again. Momo is a 5 KB local file. */
const MOMO = "/momo-logo.webp"
const failed = new Set<string>()

export function CompanyLogo({
  domain,
  name,
  large = false,
}: {
  domain?: string | null
  name?: string | null
  brandColor?: string
  large?: boolean
}) {
  const [bad, setBad] = useState(false)
  const useMomo = !domain || bad || failed.has(domain)
  const fail = () => {
    if (domain) failed.add(domain)
    setBad(true)
  }
  return (
    <span className={"iq-logo-box" + (large ? " iq-logo-box--lg" : "") + (useMomo ? " iq-logo-box--momo" : "")}>
      {useMomo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={MOMO} alt="" aria-hidden="true" style={csx("display:block")} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={"https://www.google.com/s2/favicons?domain=" + domain + "&sz=64"}
          alt={name || ""}
          loading="lazy"
          decoding="async"
          style={csx("display:block")}
          onError={fail}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth <= 16) fail()
          }}
        />
      )}
    </span>
  )
}
