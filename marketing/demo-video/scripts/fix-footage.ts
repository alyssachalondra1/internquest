/* Re-encodes footage recorded before 15 Dec 2026 (with B-frames) so Remotion can read it
   on Windows. Safe to run again: files already fixed are skipped.

   npm run fix-footage                 every feature
   npm run fix-footage -- groups       one feature */
import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { findFfmpeg, X264_ARGS } from "../capture/ffmpeg"

const ROOT = path.join(import.meta.dirname, "..", "public", "footage")
const only = process.argv[2]
const ffmpeg = findFfmpeg()[0]
const ffprobe = ffmpeg.replace(/ffmpeg(\.exe)?$/, (_m: string, ext?: string) => "ffprobe" + (ext ?? ""))

function hasBFrames(file: string): boolean {
  if (!fs.existsSync(ffprobe)) return true
  const r = spawnSync(ffprobe, ["-v", "error", "-select_streams", "v", "-show_entries", "stream=has_b_frames", "-of", "csv=p=0", file], { encoding: "utf8" })
  return r.stdout.trim() !== "0"
}

for (const feature of fs.readdirSync(ROOT)) {
  if (only && feature !== only) continue
  const dir = path.join(ROOT, feature)
  if (!fs.statSync(dir).isDirectory()) continue
  for (const name of ["phone.mp4", "laptop.mp4"]) {
    const file = path.join(dir, name)
    if (!fs.existsSync(file)) continue
    if (!hasBFrames(file)) {
      console.log("· " + feature + "/" + name + " already fine")
      continue
    }
    const tmp = file.replace(/\.mp4$/, ".fixing.mp4")
    const r = spawnSync(ffmpeg, ["-y", "-v", "error", "-i", file, ...X264_ARGS, tmp], { stdio: "inherit" })
    if (r.status !== 0 || !fs.existsSync(tmp)) {
      console.error("✗ " + feature + "/" + name + " failed")
      continue
    }
    fs.renameSync(tmp, file)
    console.log("✓ " + feature + "/" + name)
  }
}
