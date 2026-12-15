import React from "react"

/* A modern phone with a 393x852 screen ratio, flat edges and a pill-shaped camera
   cut-out. Drawn here (no Apple artwork or logo), so it can be used freely.
   `width` is the outer width in px; the height follows. */
export const PHONE_RATIO = 852 / 393

export const PhoneFrame: React.FC<{ width: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  width,
  children,
  style,
}) => {
  const edge = width * 0.028 // metal rim
  const bezel = width * 0.03 // black border around the screen
  const screenW = width - 2 * (edge + bezel)
  const screenH = screenW * PHONE_RATIO
  const height = screenH + 2 * (edge + bezel)
  const outerR = width * 0.165
  const innerR = outerR - edge
  const screenR = innerR - bezel * 0.9
  const btn = (top: number, h: number, side: "l" | "r") => (
    <div
      style={{
        position: "absolute",
        top: height * top,
        [side === "l" ? "left" : "right"]: -width * 0.012,
        width: width * 0.016,
        height: height * h,
        borderRadius: width * 0.01,
        background: "linear-gradient(90deg,#8d8e93,#cfd0d4 45%,#7c7d82)",
      }}
    />
  )
  return (
    <div style={{ position: "relative", width, height, ...style }}>
      {btn(0.17, 0.035, "l")}
      {btn(0.235, 0.06, "l")}
      {btn(0.31, 0.06, "l")}
      {btn(0.27, 0.1, "r")}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: outerR,
          background: "linear-gradient(135deg,#d9dadf 0%,#8f9095 22%,#c9cace 50%,#7d7e83 78%,#cfd0d5 100%)",
          boxShadow: `0 ${width * 0.06}px ${width * 0.12}px rgba(30,20,60,.28), 0 ${width * 0.01}px ${width * 0.02}px rgba(30,20,60,.25)`,
        }}
      />
      <div style={{ position: "absolute", inset: edge, borderRadius: innerR, background: "#050507" }} />
      <div
        style={{
          position: "absolute",
          left: edge + bezel,
          top: edge + bezel,
          width: screenW,
          height: screenH,
          borderRadius: screenR,
          overflow: "hidden",
          background: "#fff",
        }}
      >
        {children}
        {/* camera pill */}
        <div
          style={{
            position: "absolute",
            top: screenH * 0.013,
            left: "50%",
            transform: "translateX(-50%)",
            width: screenW * 0.31,
            height: screenH * 0.043,
            borderRadius: 999,
            background: "#000",
          }}
        />
      </div>
    </div>
  )
}

export function phoneHeight(width: number) {
  const edge = width * 0.028
  const bezel = width * 0.03
  return (width - 2 * (edge + bezel)) * PHONE_RATIO + 2 * (edge + bezel)
}
