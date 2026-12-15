import type { Scene } from "./index"

/* Official Magang group: search, filter by city, open a job, save it. */
const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    const { page, T } = a
    await a.pause(1000)
    await a.nav("/groups")
    await a.pause(1000)
    await a.press(page.locator(".iq-icard").filter({ hasText: "SLOEMAGANG" }).first(), 300)
    await page.waitForURL(/\/groups\//, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1500)
    const q = page.locator(".iq-gsearch input").first()
    await a.scrollTo(q, a.mobile ? 160 : 140)
    await a.type(q, "supply chain", 900)
    const city = page.locator(".iq-gsearch__city")
    if (await city.isVisible().catch(() => false)) {
      await a.press(city, 300)
      const options = await city.locator("option").allTextContents()
      const jakarta = options.find((o) => /jakarta/i.test(o))
      if (jakarta) await city.selectOption({ label: jakarta })
      await a.pause(900)
    }
    await a.type(q, "intern", 900)
    await a.scroll(a.mobile ? 400 : 250, 1200)
    const details = page.getByRole("button", { name: T("Details") }).first()
    await a.press(details, 1500)
    const save = page.locator(".iq-modal button.iq-btn--primary").first()
    if (await save.isVisible().catch(() => false)) await a.press(save, 1800)
    await a.pause(800)
  },
}
export default scene
