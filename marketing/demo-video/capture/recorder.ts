import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import type { CDPSession, Page } from "playwright"
import type { DeviceId, FeatureId, FootageMeta } from "../src/features"

/* High-resolution recording through the Chrome DevTools screencast. Playwright's own
   video is capped near the CSS viewport size; the screencast sends frames at the
   device pixel size (1179x2556 on the phone, 3024x1964 on the laptop). Frames only
   arrive when something changes, so each one is held until the next arrives.

   Waiting for AI is boring to watch: wrap it in fast(), and that stretch plays at
   FAST_SPEED in the output. Pointer events are logged so Remotion can draw taps
   and a cursor on top, or leave them out. */

const FPS = 30
const FAST_SPEED = 8

type Frame = { file: string; ts: number }

export class Recorder {
  private cdp!: CDPSession
  private frames: Frame[] = []
  private fastSpans: { start: number; end: number }[] = []
  private events: { ts: number; kind: "tap" | "click" | "move"; x: number; y: number }[] = []
  private startTs = 0
  private dir: string
  private pending = 0

  constructor(
    private page: Page,
    private feature: FeatureId,
    private device: DeviceId,
    private viewport: { width: number; height: number; dpr: number },
    framesRoot: string,
  ) {
    this.dir = path.join(framesRoot, feature + "-" + device)
    fs.rmSync(this.dir, { recursive: true, force: true })
    fs.mkdirSync(this.dir, { recursive: true })
  }

  now(): number {
    return Date.now() / 1000
  }

  async start() {
    this.cdp = await this.page.context().newCDPSession(this.page)
    this.cdp.on("Page.screencastFrame", async (f) => {
      this.pending++
      try {
        const file = path.join(this.dir, String(this.frames.length).padStart(6, "0") + ".jpg")
        fs.writeFileSync(file, Buffer.from(f.data, "base64"))
        this.frames.push({ file, ts: f.metadata.timestamp ?? this.now() })
        await this.cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {})
      } finally {
        this.pending--
      }
    })
    const { width, height, dpr } = this.viewport
    await this.cdp.send("Page.startScreencast", {
      format: "jpeg",
      quality: 92,
      maxWidth: width * dpr,
      maxHeight: height * dpr,
      everyNthFrame: 1,
    })
    this.startTs = this.now()
  }

  /* Pointer position in CSS pixels, logged at the current time. */
  mark(kind: "tap" | "click" | "move", x: number, y: number) {
    this.events.push({ ts: this.now(), kind, x, y })
  }

  /* Run fn; the time it takes plays FAST_SPEED times faster in the output. */
  async fast<T>(fn: () => Promise<T>): Promise<T> {
    const start = this.now()
    try {
      return await fn()
    } finally {
      this.fastSpans.push({ start, end: this.now() })
    }
  }

  /* Recording seconds to output seconds, after the fast stretches are squeezed. */
  private warp(ts: number): number {
    let out = 0
    let cursor = this.startTs
    for (const s of [...this.fastSpans].sort((a, b) => a.start - b.start)) {
      if (ts <= s.start) break
      out += Math.max(0, s.start - cursor)
      const inside = Math.min(ts, s.end) - s.start
      out += inside / FAST_SPEED
      cursor = s.end
      if (ts <= s.end) return out
    }
    return out + Math.max(0, ts - cursor)
  }

  /* Stop, then write public/footage/<feature>/<device>.mp4 and .json. */
  async stop(footageRoot: string, ffmpeg: string[]): Promise<FootageMeta> {
    const endTs = this.now()
    await this.cdp.send("Page.stopScreencast").catch(() => {})
    for (let i = 0; i < 50 && this.pending > 0; i++) await new Promise((r) => setTimeout(r, 50))
    if (this.frames.length === 0) throw new Error("No frames were recorded for " + this.feature + "/" + this.device)

    // Concat list: each frame held until the next one (output time).
    const lines: string[] = []
    const frames = this.frames.filter((f) => f.ts >= this.startTs - 1)
    for (let i = 0; i < frames.length; i++) {
      const a = this.warp(Math.max(frames[i].ts, this.startTs))
      const b = this.warp(i + 1 < frames.length ? frames[i + 1].ts : endTs)
      const d = Math.max(1 / FPS, b - a)
      lines.push("file '" + frames[i].file.replace(/\\/g, "/").replace(/'/g, "'\\''") + "'")
      lines.push("duration " + d.toFixed(4))
    }
    lines.push("file '" + frames[frames.length - 1].file.replace(/\\/g, "/") + "'")
    const list = path.join(this.dir, "list.txt")
    fs.writeFileSync(list, lines.join("\n"))

    const outDir = path.join(footageRoot, this.feature)
    fs.mkdirSync(outDir, { recursive: true })
    const mp4 = path.join(outDir, this.device + ".mp4")
    const { width, height, dpr } = this.viewport
    // H.264 needs even sizes (393 x 3 = 1179 is odd).
    const W = Math.round(width * dpr / 2) * 2
    const H = Math.round(height * dpr / 2) * 2
    const res = spawnSync(
      ffmpeg[0],
      [
        ...ffmpeg.slice(1),
        "-y",
        "-loglevel", "error",
        "-f", "concat",
        "-safe", "0",
        "-i", list,
        // Even sizes for H.264, same size every frame.
        "-vf", `scale=${W}:${H}:flags=lanczos,format=yuv420p`,
        "-fps_mode", "cfr",
        "-r", String(FPS),
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "16",
        "-movflags", "+faststart",
        mp4,
      ],
      { stdio: "inherit", shell: process.platform === "win32" },
    )
    if (res.status !== 0) throw new Error("ffmpeg failed for " + mp4)

    const durationSec = this.warp(endTs)
    const meta: FootageMeta = {
      feature: this.feature,
      device: this.device,
      fps: FPS,
      width: W,
      height: H,
      durationSec: Math.round(durationSec * 1000) / 1000,
      viewport: this.viewport,
      events: this.events
        .filter((e) => e.ts >= this.startTs && e.ts <= endTs)
        .map((e) => ({ t: Math.round(this.warp(e.ts) * 1000) / 1000, kind: e.kind, x: Math.round(e.x), y: Math.round(e.y) })),
      recordedAt: new Date().toISOString(),
    }
    fs.writeFileSync(path.join(outDir, this.device + ".json"), JSON.stringify(meta, null, 2))
    fs.rmSync(this.dir, { recursive: true, force: true })
    return meta
  }
}
