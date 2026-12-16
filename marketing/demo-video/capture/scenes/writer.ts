import type { Scene } from "./index"

/* Cover letter for the Unilever application with AI Writer. One AI action. */
const scene: Scene = {
  start: "/internships",
  async play(a) {
    const { page, T } = a
    await a.pause(900)
    await a.press(page.locator(".iq-tab").filter({ hasText: T("All") }).first(), 700)
    await a.press(page.locator(".iq-icard").filter({ hasText: "Unilever" }).first(), 300)
    await page.waitForURL(/\/internships\//, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(900)
    const ai = page.locator('a[href^="/ai?internship="]').first()
    await a.scrollTo(ai, 300)
    await a.press(ai, 300)
    await page.waitForURL(/\/ai/, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1200)
    // The Type select is the one that has a cover_letter option (the first select on the
    // page fills the form from a saved job).
    const type = page.locator("select.iq-select").filter({ has: page.locator('option[value="cover_letter"]') }).first()
    await a.scrollTo(type, a.mobile ? 260 : 200)
    await a.press(type, 200)
    await page.keyboard.press("Escape").catch(() => {})
    await type.selectOption("cover_letter")
    await a.pause(700)
    const gen = page.locator(".iq-btn--primary.iq-btn--block").first()
    await a.scrollTo(gen, a.mobile ? 420 : 300)
    await a.press(gen, 200)
    await a.fast(() => page.getByRole("button", { name: T("Regenerate") }).first().waitFor({ timeout: 120000 }))
    await a.pause(1200)
    await a.scroll(a.mobile ? 700 : 450, 2200)
    await a.pause(1500)
  },
}
export default scene
