import React from "react"

/* A thin modern laptop with a 1512x982 screen ratio and a small camera notch.
   Drawn here (no Apple artwork or logo). `width` is the width of the base; the
   lid is a little narrower, like the real thing. */
export const LAPTOP_RATIO = 982 / 1512

export function laptopSize(width: number) {
  const lidW = width * 0.88
  const bezel = lidW * 0.018
  const screenW = lidW - 2 * bezel
  const screenH = screenW * LAPTOP_RATIO
  const lidH = screenH + bezel * 2.2
  const baseH = width * 0.026
  return { lidW, bezel, screenW, screenH, lidH, baseH, height: lidH + baseH }
}

export const LaptopFrame: React.FC<{ width: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  width,
  children,
  style,
}) => {
  const s = laptopSize(width)
  const r = s.lidW * 0.025
  return (
    <div style={{ position: "relative", width, height: s.height, ...style }}>
      {/* lid */}
      <div
        style={{
          position: "absolute",
          left: (width - s.lidW) / 2,
          top: 0,
          width: s.lidW,
          height: s.lidH,
          borderRadius: `${r}px ${r}px ${r * 0.25}px ${r * 0.25}px`,
          background: "#0b0b0e",
          boxShadow: "inset 0 0 0 2px #3a3a40",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: s.bezel,
            top: s.bezel * 1.2,
            width: s.screenW,
            height: s.screenH,
            borderRadius: r * 0.35,
            overflow: "hidden",
            background: "#fff",
          }}
        >
          {children}
        </div>
        {/* camera notch */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translateX(-50%)",
            width: s.lidW * 0.1,
            height: s.bezel * 1.9,
            borderRadius: `0 0 ${s.bezel}px ${s.bezel}px`,
            background: "#0b0b0e",
          }}
        />
      </div>
      {/* base */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: s.lidH,
          width,
          height: s.baseH,
          borderRadius: `${s.baseH * 0.15}px ${s.baseH * 0.15}px ${s.baseH * 0.9}px ${s.baseH * 0.9}px`,
          background: "linear-gradient(180deg,#e3e4e8 0%,#c3c4c9 40%,#8e8f95 100%)",
          boxShadow: `0 ${width * 0.02}px ${width * 0.04}px rgba(30,20,60,.25)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 0,
            transform: "translateX(-50%)",
            width: width * 0.14,
            height: s.baseH * 0.35,
            borderRadius: `0 0 ${s.baseH}px ${s.baseH}px`,
            background: "linear-gradient(180deg,#a9aab0,#c9cacf)",
          }}
        />
      </div>
    </div>
  )
}
