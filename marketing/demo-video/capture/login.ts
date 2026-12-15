import type { Browser } from "playwright"
import fs from "node:fs"
import path from "node:path"
import { BASE_URL, DEMO_EMAIL, DEMO_PASSWORD, LANG, quietScript } from "./config"

/* Logs in once and keeps the session in capture/.auth/state.json, so each clip
   starts already signed in. */
export const AUTH_FILE = path.join(import.meta.dirname, ".auth", "state.json")

export async function ensureLogin(browser: Browser, fresh = false) {
  if (!fresh && fs.existsSync(AUTH_FILE)) return
  if (!DEMO_PASSWORD) throw new Error("DEMO_PASSWORD is empty. Fill it in marketing/demo-video/.env")
  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true })
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await ctx.addCookies([{ name: "sloe-lang", value: LANG, url: BASE_URL }])
  await ctx.addInitScript(quietScript())
  ctx.setDefaultNavigationTimeout(90000)
  const page = await ctx.newPage()
  await page.goto(BASE_URL + "/login", { waitUntil: "domcontentloaded" })
  const email = page.locator('input[type="email"]').first()
  if (!(await email.isVisible().catch(() => false))) {
    // Some layouts show the providers first; open the email form.
    await page.getByRole("button", { name: /email/i }).first().click().catch(() => {})
  }
  await email.fill(DEMO_EMAIL)
  const pw = page.locator('input[type="password"]').first()
  await pw.fill(DEMO_PASSWORD)
  await pw.press("Enter")
  await page.waitForURL(/\/dashboard/, { timeout: 60000, waitUntil: "domcontentloaded" })
  await ctx.storageState({ path: AUTH_FILE })
  await ctx.close()
  console.log("Logged in as " + DEMO_EMAIL)
}
