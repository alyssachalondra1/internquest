"use client"

import { useState } from "react"
import { csx } from "@/lib/csx"
import { Icon } from "@/components/Icons"

// Small stat icon. Streak / XP are custom uploaded PNGs in /public
// (/icon-streak.png, /icon-xp.png). The AI Action icon is the app's own line
// icon (ic-bolt), so it inherits the current colour and matches the UI instead
// of the old diamond PNG.
//
// FALLBACK: if a PNG file is missing, a matching emoji is shown instead of a
// broken image, so the streak / XP number is always readable.
const EMOJI: Record<"streak" | "xp", string> = {
  streak: "\uD83D\uDD25", // fire
  xp: "\u2B50", // star
}

export function StatIcon({ name, size = 18 }: { name: "streak" | "xp" | "actions"; size?: number }) {
  const [failed, setFailed] = useState(false)

  if (name === "actions") {
    return (
      <Icon name="ic-bolt" className="ic iq-staticon" style={csx("width:" + size + "px;height:" + size + "px")} />
    )
  }

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className="iq-staticon"
        style={csx("font-size:" + Math.round(size * 0.9) + "px;line-height:1")}
      >
        {EMOJI[name]}
      </span>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={"/icon-" + name + ".png"}
      alt=""
      aria-hidden="true"
      className="iq-staticon"
      style={csx("width:" + size + "px;height:" + size + "px")}
      onError={() => setFailed(true)}
    />
  )
}
