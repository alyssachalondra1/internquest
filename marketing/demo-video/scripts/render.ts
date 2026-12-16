/* Renders the recorded features to files you can drop into any editor.

   npm run render:all                          every recorded feature, every variant
   npm run render -- --only groups,poster      some features
   npm run render -- --only groups --variants combo
   npm run render -- --only groups --bg dark   another background for the 9:16 combo
   npm run render -- --only groups --force     render again even if the files exist

   Per feature, in out/<feature>/:
     combo-9x16.mp4     1080x1920 laptop + phone on a background, ready for TikTok
     phone-alpha.mov    1080x1920 phone only, transparent (ProRes 4444)
     laptop-alpha.mov   1920x1280 laptop only, transparent (ProRes 4444)
     raw-phone.mp4      the screen recording without a frame (1179x2556)
     raw-laptop.mp4     the screen recording without a frame (3024x1964)
   The .mov files keep transparency in Premiere, DaVinci Resolve, Final Cut and
   CapCut desktop. */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { bundle } from "@remotion/bundler"
import { renderMedia, selectComposition } from "@remotion/renderer"
import { FEATURES } from "../src/features"

const ROOT = path.join(import.meta.dirname, "..")
const arg = (n: string) => {
  const i = process.argv.indexOf("--" + n)
  return i >= 0 ? (process.argv[i + 1] ?? "") : null
}
const only = (arg("only") || "").split(",").map((s) => s.trim()).filter(Boolean)
const variants = (arg("variants") || "combo,phone,laptop,raw").split(",").map((s) => s.trim())
const bg = arg("bg") || "pastel"
const pointer = arg("pointer") !== "off"
const force = process.argv.includes("--force")
const failed: string[] = []
/* Parallel frames. Every frame pulls two full-resolution videos (about 12 MB and 24 MB a
   frame), so few threads with a big frame cache is faster and steadier than many. */
const concurrency = Number(arg("concurrency")) || 2
/* Remotion's video frame cache. Too small and frames are dropped before they are used:
   "No frame found at position". Half the free memory, between 1.5 and 6 GB. */
const GB = 1024 ** 3
const cacheBytes = Math.round(Math.min(6 * GB, Math.max(1.5 * GB, os.freemem() * 0.5)))
const frameRange = arg("frames") ? (arg("frames")!.split("-").map(Number) as [number, number]) : null

if (!process.argv.includes("--all") && only.length === 0) {
  console.log("Say which features: --only groups,poster   or everything: --all")
  console.log("Features: " + FEATURES.map((f) => f.id).join(", "))
  process.exit(1)
}

function copyPlain(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true })
  for (const name of fs.readdirSync(src)) {
    if (name.startsWith(".")) continue
    const from = path.join(src, name)
    const to = path.join(dest, name)
    if (fs.statSync(from).isDirectory()) copyPlain(from, to)
    else fs.copyFileSync(from, to)
  }
}

async function main() {
  const footage = path.join(ROOT, "public", "footage")
  const todo = FEATURES.filter((f) => only.length === 0 || only.includes(f.id)).filter((f) => {
    const ok = fs.existsSync(path.join(footage, f.id, "phone.json")) || fs.existsSync(path.join(footage, f.id, "laptop.json"))
    if (!ok) console.log("· " + f.id + ": no footage yet, run npm run capture -- --only " + f.id)
    return ok
  })
  if (todo.length === 0) return

  console.log("Bundling… (" + concurrency + " threads, frame cache " + (cacheBytes / GB).toFixed(1) + " GB)")
  // Copy public/ to a temp folder with plain file copies. Inside OneDrive, files that are
  // not kept on the device look like symbolic links to Node, and Remotion's own copy
  // then fails on Windows with EPERM.
  const publicDir = path.join(os.tmpdir(), "sloe-demo-public")
  fs.rmSync(publicDir, { recursive: true, force: true })
  copyPlain(path.join(ROOT, "public"), publicDir)
  const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src", "index.ts"), publicDir })
  // Remotion downloads its own headless Chrome; REMOTION_BROWSER points to another one.
  const browserExecutable = process.env.REMOTION_BROWSER || null

  for (const f of todo) {
    const dir = path.join(ROOT, "out", f.id)
    fs.mkdirSync(dir, { recursive: true })
    const jobs: { id: string; file: string; alpha: boolean; props: Record<string, unknown> }[] = []
    const has = (d: string) => fs.existsSync(path.join(footage, f.id, d + ".json"))
    const missing = (["phone", "laptop"] as const).filter((d) => !has(d))
    if (missing.length) console.log("· " + f.id + ": no " + missing.join(" or ") + " footage yet, skipping what needs it")
    if (variants.includes("combo") && !missing.length) jobs.push({ id: "Combo-" + f.id, file: "combo-9x16.mp4", alpha: false, props: { bg, pointer } })
    if (variants.includes("phone") && has("phone")) jobs.push({ id: "Phone-" + f.id, file: "phone-alpha.mov", alpha: true, props: { pointer } })
    if (variants.includes("laptop") && has("laptop")) jobs.push({ id: "Laptop-" + f.id, file: "laptop-alpha.mov", alpha: true, props: { pointer } })

    for (const j of jobs) {
      const out = path.join(dir, j.file)
      if (!force && fs.existsSync(out)) {
        console.log("· " + f.id + " · " + j.file + " already rendered (--force to redo)")
        continue
      }
      // Render to a temporary name so a crash never leaves a half file that looks finished.
      const tmp = out + ".part" + path.extname(out)
      let err: unknown = null
      for (const attempt of [1, 2]) {
        // A crashed browser is nearly always out of memory: the second try uses one thread.
        const threads = attempt === 1 ? concurrency : 1
        process.stdout.write((attempt === 1 ? "▶ " : "  again with 1 thread: ") + f.id + " · " + j.file + " ")
        try {
          const composition = await selectComposition({ serveUrl, id: j.id, inputProps: j.props, browserExecutable })
          let last = -1
          await renderMedia({
            serveUrl,
            composition,
            inputProps: j.props,
            outputLocation: tmp,
            browserExecutable,
            concurrency: threads,
            frameRange,
            offthreadVideoCacheSizeInBytes: cacheBytes,
            ...(j.alpha
              ? { codec: "prores" as const, proResProfile: "4444" as const, imageFormat: "png" as const, pixelFormat: "yuva444p10le" as const }
              : { codec: "h264" as const, crf: 17, imageFormat: "jpeg" as const, jpegQuality: 95 }),
            onProgress: ({ progress }) => {
              const p = Math.floor(progress * 10)
              if (p !== last) {
                last = p
                process.stdout.write(".")
              }
            },
          })
          fs.renameSync(tmp, out)
          console.log(" done")
          err = null
          break
        } catch (e) {
          err = e
          console.log(" failed")
          fs.rmSync(tmp, { force: true })
        }
      }
      if (err) {
        failed.push(f.id + " · " + j.file)
        console.error("  " + String((err as Error)?.message ?? err).split("\n")[0])
      }
    }
    if (variants.includes("raw")) {
      for (const d of ["phone", "laptop"]) {
        const src = path.join(footage, f.id, d + ".mp4")
        if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dir, "raw-" + d + ".mp4"))
      }
    }
    console.log("✓ " + f.id + " → " + path.relative(ROOT, dir))
  }
  if (failed.length) {
    console.log("\nNot rendered: " + failed.join(", "))
    console.log("Close other apps and run the same command again. Finished files are skipped.")
    process.exitCode = 1
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
