import React from "react"
import { AbsoluteFill } from "remotion"
import type { FootageMeta } from "../features"

/* Taps (phone) and a cursor with click rings (laptop), drawn from the events the
   capture logged. Positions are in viewport percent, so they scale with any frame. */
export const Pointer: React.FC<{ meta: FootageMeta; kind: "phone" | "laptop"; t: number }> = ({ meta, kind, t }) => {
  const { width, height } = meta.viewport
  const pct = (x: number, y: number) => ({ left: (x / width) * 100 + "%", top: (y / height) * 100 + "%" })
  const presses = meta.events.filter((e) => e.kind !== "move" && t >= e.t && t - e.t < 0.6)

  const rings = presses.map((e, i) => {
    const k = (t - e.t) / 0.6
    const size = kind === "phone" ? 14 + 10 * k : 9 + 7 * k
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          ...pct(e.x, e.y),
          width: size + "%",
          aspectRatio: "1",
          transform: "translate(-50%,-50%)",
          borderRadius: "50%",
          background: kind === "phone" ? `rgba(255,255,255,${0.55 * (1 - k)})` : "transparent",
          border: `${kind === "phone" ? 6 : 4}px solid rgba(109,74,255,${0.85 * (1 - k)})`,
          boxShadow: `0 0 0 2px rgba(255,255,255,${0.6 * (1 - k)})`,
        }}
      />
    )
  })

  if (kind === "phone") return <AbsoluteFill style={{ pointerEvents: "none" }}>{rings}</AbsoluteFill>

  // Laptop cursor: last known position, eased between logged moves.
  const moves = meta.events.filter((e) => e.t <= t)
  if (moves.length === 0) return <AbsoluteFill>{rings}</AbsoluteFill>
  const p = moves[moves.length - 1]
  const pressing = presses.some((e) => t - e.t < 0.15)
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {rings}
      <svg
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          ...pct(p.x, p.y),
          width: "2.1%",
          transform: `translate(-14%,-6%) scale(${pressing ? 0.88 : 1})`,
          filter: "drop-shadow(0 2px 3px rgba(0,0,0,.35))",
        }}
      >
        <path d="M3 2 L3 20 L8 15.5 L11.5 22.5 L14.5 21 L11 14 L18 14 Z" fill="#111" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </AbsoluteFill>
  )
}
