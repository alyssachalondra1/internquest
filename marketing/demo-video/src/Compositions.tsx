import React from "react"
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion"
import type { Clip } from "./footage"
import { PhoneFrame, phoneHeight } from "./components/PhoneFrame"
import { LaptopFrame, laptopSize } from "./components/LaptopFrame"
import { Screen } from "./components/Screen"

export type Bg = "pastel" | "transparent" | "white" | "dark"

export type ClipProps = {
  feature: string
  title: string
  phone: Clip
  laptop: Clip
  /* Draw taps and the cursor from the recorded events. */
  pointer: boolean
  bg: Bg
  /* Ease in at the start (off for clean overlays). */
  intro: boolean
}

const BG: Record<Bg, React.CSSProperties> = {
  pastel: { background: "radial-gradient(120% 80% at 15% 0%,#ffd9ec 0%,rgba(255,217,236,0) 60%),radial-gradient(110% 80% at 100% 30%,#e3dcff 0%,rgba(227,220,255,0) 60%),linear-gradient(180deg,#fbf7ff 0%,#eef2ff 100%)" },
  transparent: {},
  white: { background: "#ffffff" },
  dark: { background: "radial-gradient(120% 80% at 20% 0%,#2d2350 0%,#0f0c1d 70%)" },
}

function useIntro(enabled: boolean, delay = 0) {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  if (!enabled) return 1
  return spring({ frame: frame - delay, fps, config: { damping: 18, mass: 0.7 } })
}

/* 1080x1920. Laptop behind, phone in front, centered between the top band (captions,
   y < 250) and the bottom band (TikTok buttons and captions, y > 1520) so text can be
   added later without covering the screens. */
export const Combo: React.FC<ClipProps> = (p) => {
  const frame = useCurrentFrame()
  const inLaptop = useIntro(p.intro)
  const inPhone = useIntro(p.intro, 6)
  const laptopW = 1000
  const lap = laptopSize(laptopW)
  const phoneW = 430
  const float = p.intro ? Math.sin(frame / 38) * 6 : 0
  return (
    <AbsoluteFill style={BG[p.bg]}>
      <div
        style={{
          position: "absolute",
          left: (1080 - laptopW) / 2,
          top: 300,
          opacity: inLaptop,
          transform: `translateY(${interpolate(inLaptop, [0, 1], [60, 0])}px)`,
        }}
      >
        <LaptopFrame width={laptopW}>
          <Screen clip={p.laptop} pointer={p.pointer} kind="laptop" label={p.title} />
        </LaptopFrame>
      </div>
      <div
        style={{
          position: "absolute",
          right: 70,
          top: 300 + lap.height - 260,
          opacity: inPhone,
          transform: `translateY(${interpolate(inPhone, [0, 1], [90, 0]) + float}px)`,
        }}
      >
        <PhoneFrame width={phoneW}>
          <Screen clip={p.phone} pointer={p.pointer} kind="phone" label={p.title} />
        </PhoneFrame>
      </div>
    </AbsoluteFill>
  )
}

/* 1080x1920, the phone alone and large. Transparent by default: drop it on any video. */
export const PhoneOnly: React.FC<ClipProps> = (p) => {
  const k = useIntro(p.intro)
  const w = 860
  const h = phoneHeight(w)
  return (
    <AbsoluteFill style={{ ...BG[p.bg], alignItems: "center", justifyContent: "center" }}>
      <div style={{ opacity: k, transform: `translateY(${interpolate(k, [0, 1], [80, 0])}px)` }}>
        <PhoneFrame width={w} style={{ height: h }}>
          <Screen clip={p.phone} pointer={p.pointer} kind="phone" label={p.title} />
        </PhoneFrame>
      </div>
    </AbsoluteFill>
  )
}

/* 1920x1280, the laptop alone. Transparent by default. */
export const LaptopOnly: React.FC<ClipProps> = (p) => {
  const k = useIntro(p.intro)
  return (
    <AbsoluteFill style={{ ...BG[p.bg], alignItems: "center", justifyContent: "center" }}>
      <div style={{ opacity: k, transform: `translateY(${interpolate(k, [0, 1], [60, 0])}px)` }}>
        <LaptopFrame width={1800}>
          <Screen clip={p.laptop} pointer={p.pointer} kind="laptop" label={p.title} />
        </LaptopFrame>
      </div>
    </AbsoluteFill>
  )
}
