import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"

/* Remotion ships its own ffmpeg in a platform package, so nothing else needs to be
   installed. Falls back to an ffmpeg on PATH. */
export function findFfmpeg(): string[] {
  const require = createRequire(import.meta.url)
  const pkgs = [
    "@remotion/compositor-win32-x64-msvc",
    "@remotion/compositor-darwin-arm64",
    "@remotion/compositor-darwin-x64",
    "@remotion/compositor-linux-x64-gnu",
    "@remotion/compositor-linux-x64-musl",
    "@remotion/compositor-linux-arm64-gnu",
    "@remotion/compositor-linux-arm64-musl",
  ]
  for (const p of pkgs) {
    try {
      const dir = path.dirname(require.resolve(p + "/package.json"))
      for (const name of ["ffmpeg.exe", "ffmpeg"]) {
        const bin = path.join(dir, name)
        if (fs.existsSync(bin)) return [bin]
      }
    } catch {
      // not installed for this platform
    }
  }
  return ["ffmpeg"]
}

/* H.264 settings for footage. No B-frames and a keyframe every half second, because
   Remotion's frame extractor on Windows fails ("No frame found at position") on
   files with B-frames. */
export const X264_ARGS = [
  "-c:v", "libx264",
  "-preset", "medium",
  "-crf", "16",
  "-bf", "0",
  "-g", "15",
  "-pix_fmt", "yuv420p",
  "-movflags", "+faststart",
]
