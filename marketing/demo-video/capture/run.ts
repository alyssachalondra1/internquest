/* Records every feature (or some) on the phone and the laptop.

   npm run capture                          all features, both devices
   npm run capture -- --only groups,poster  some features
   npm run capture -- --device phone        one device
   npm run capture -- --headed              watch the browser while it records
   npm run capture -- --relogin             sign in again (after a password change)

   Output: public/footage/<feature>/phone.mp4|json and laptop.mp4|json, used by Remotion. */
import fs from "node:fs"
import path from "node:path"
import { chromium, devices as pwDevices } from "playwright"
import { DEVICES, FEATURES, type DeviceId, type FeatureId } from "../src/features"
import { BASE_URL, LANG, quietScript } from "./config"
import { ensureLogin, AUTH_FILE } from "./login"
import { Recorder } from "./recorder"
import { makeAct } from "./act"
import { SCENES } from "./scenes/index"
import { findFfmpeg } from "./ffmpeg"
import { resetDemo } from "../scripts/reset-demo"

const ROOT = path.join(import.meta.dirname, "..")
const FOOTAGE = path.join(ROOT, "public", "footage")
const FRAMES = path.join(import.meta.dirname, ".frames")

function arg(name: string): string | null {
  const i = process.argv.indexOf("--" + name)
  return i >= 0 ? (process.argv[i + 1] ?? "") : null
}
const has = (name: string) => process.argv.includes("--" + name)

const only = (arg("only") || "").split(",").map((s) => s.trim()).filter(Boolean)
const features = FEATURES.map((f) => f.id).filter((id) => only.length === 0 || only.includes(id)) as FeatureId[]
const deviceArg = arg("device")
const devices: DeviceId[] = deviceArg === "phone" || deviceArg === "laptop" ? [deviceArg] : ["phone", "laptop"]

const unknown = only.filter((o) => !FEATURES.some((f) => f.id === o))
if (unknown.length) {
  console.error("Unknown feature: " + unknown.join(", ") + ". Use: " + FEATURES.map((f) => f.id).join(", "))
  process.exit(1)
}

async function main() {
  const ffmpeg = findFfmpeg()
  const browser = await chromium.launch({ headless: !has("headed"), executablePath: process.env.CHROMIUM_PATH || undefined })
  await ensureLogin(browser, has("relogin"))
  const failures: string[] = []

  for (const feature of features) {
    for (const device of devices) {
      // Every clip starts from the same demo data.
      await resetDemo().catch((e) => console.warn("  (demo reset skipped: " + (e as Error).message + ")"))
      const vp = DEVICES[device]
      const base = device === "phone" ? pwDevices["iPhone 15 Pro"] : {}
      const ctx = await browser.newContext({
        ...base,
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dpr,
        isMobile: device === "phone",
        hasTouch: device === "phone",
        storageState: AUTH_FILE,
        locale: LANG === "id" ? "id-ID" : "en-US",
        timezoneId: "Asia/Jakarta",
        colorScheme: "light",
        reducedMotion: "no-preference",
      })
      await ctx.addCookies([{ name: "sloe-lang", value: LANG, url: BASE_URL }])
      await ctx.addInitScript(quietScript())
      ctx.setDefaultNavigationTimeout(90000)
      const page = await ctx.newPage()
      const scene = SCENES[feature]
      const label = feature + " / " + device
      try {
        await page.goto(BASE_URL + scene.start, { waitUntil: "domcontentloaded" })
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {})
        if (page.url().includes("/login")) throw new Error("Not signed in. Run again with --relogin.")
        await page.waitForTimeout(800)
        const rec = new Recorder(page, feature, device, vp, FRAMES)
        await rec.start()
        await scene.play(makeAct(page, rec, device))
        const meta = await rec.stop(FOOTAGE, ffmpeg)
        console.log("✓ " + label + "  " + meta.durationSec.toFixed(1) + " s  " + meta.width + "x" + meta.height)
      } catch (e) {
        failures.push(label)
        const shot = path.join(ROOT, "out", "capture-errors", feature + "-" + device + ".png")
        fs.mkdirSync(path.dirname(shot), { recursive: true })
        await page.screenshot({ path: shot }).catch(() => {})
        console.error("✗ " + label + ": " + (e as Error).message.split("\n")[0])
        console.error("  Screenshot of the moment it stopped: " + path.relative(ROOT, shot))
      } finally {
        await ctx.close()
      }
    }
  }
  await browser.close()
  await resetDemo().catch(() => {})
  writeManifest()
  if (failures.length) {
    console.error("\nNot recorded: " + failures.join(", "))
    process.exit(1)
  }
  console.log("\nDone. Preview with: npm run studio")
}

/* public/footage/manifest.json: which features and devices have footage. */
function writeManifest() {
  const items = FEATURES.map((f) => ({
    id: f.id,
    phone: fs.existsSync(path.join(FOOTAGE, f.id, "phone.json")),
    laptop: fs.existsSync(path.join(FOOTAGE, f.id, "laptop.json")),
  }))
  fs.writeFileSync(path.join(FOOTAGE, "manifest.json"), JSON.stringify(items, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
