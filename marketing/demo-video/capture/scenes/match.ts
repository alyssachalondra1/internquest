import type { Scene } from "./index"

/* CV match on the Unilever application. One AI action on the demo account. */
const scene: Scene = {
  start: "/internships",
  async play(a) {
    const { page, T } = a
    await a.pause(900)
    await a.press(page.locator(".iq-tab").filter({ hasText: T("All") }).first(), 700)
    await a.press(page.locator(".iq-icard").filter({ hasText: "Unilever" }).first(), 300)
    await page.waitForURL(/\/internships\//, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1000)
    const btn = page.getByRole("button", { name: new RegExp(T("Check match & tips") + "|" + T("Recalculate")) }).first()
    await a.scrollTo(btn, a.mobile ? 380 : 300)
    await a.press(btn, 200)
    await a.fast(() => page.getByText(T("How to boost your chances")).first().waitFor({ timeout: 120000 }))
    await a.pause(1500)
    await a.scroll(a.mobile ? 520 : 360, 1500)
    await a.pause(1800)
  },
}
export default scene
