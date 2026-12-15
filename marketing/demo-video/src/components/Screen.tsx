import React from "react"
import { AbsoluteFill, Freeze, OffthreadVideo, useCurrentFrame } from "remotion"
import type { Clip } from "../footage"
import { FPS, frames } from "../footage"
import { Pointer } from "./Pointer"

/* The recorded screen, filling its box. Holds the last frame when the clip is shorter
   than the composition, so a phone and a laptop clip of different lengths can share
   one video. Shows a quiet placeholder when nothing has been recorded yet. */
export const Screen: React.FC<{
  clip: Clip
  pointer: boolean
  kind: "phone" | "laptop"
  label: string
}> = ({ clip, pointer, kind, label }) => {
  const frame = useCurrentFrame()
  if (!clip) {
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(160deg,#eef0ff,#fbe9f3)",
          alignItems: "center",
          justifyContent: "center",
          color: "#6b6b85",
          fontFamily: "sans-serif",
          fontSize: kind === "phone" ? 34 : 40,
          textAlign: "center",
          padding: 40,
        }}
      >
        {label}
        <br />
        belum direkam
      </AbsoluteFill>
    )
  }
  const last = frames(clip.meta.durationSec) - 1
  const video = <OffthreadVideo src={clip.src} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  return (
    <AbsoluteFill>
      {frame >= last ? <Freeze frame={last}>{video}</Freeze> : video}
      {pointer && <Pointer meta={clip.meta} kind={kind} t={Math.min(frame, last) / FPS} />}
    </AbsoluteFill>
  )
}
