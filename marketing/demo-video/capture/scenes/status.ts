import type { Scene } from "./index"

/* The job list by stage, then one application moves from Interview to Offer.
   Changes the demo data; `npm run demo:reset` (or the capture run) puts it back. */
const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    const { page } = a
    await a.pause(1000)
    await a.nav("/internships")
    await a.pause(800)
    await a.scroll(a.mobile ? 500 : 300, 1200)
    await a.scroll(-(a.mobile ? 500 : 300), 900)
    // All tab (the list only has Active and All), then the Gojek card at Interview.
    await a.press(page.locator(".iq-tab").filter({ hasText: a.T("All") }).first(), 900)
    await a.press(page.locator(".iq-icard").filter({ hasText: "Gojek" }).first(), 300)
    await page.waitForURL(/\/internships\//, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1200)
    const yes = page.locator(".iq-btn--green.iq-btn--block").first()
    await a.scrollTo(yes, a.mobile ? 300 : 260)
    await a.press(yes, 900)
    await a.press(page.locator(".iq-pop .iq-btn--primary").first(), 300)
    await a.fast(() => page.getByText(a.T("Congrats, you got an offer!")).first().waitFor({ timeout: 60000 }))
    await a.pause(2200)
    await a.press(page.getByRole("button", { name: a.T("Continue") }).first(), 900)
    await a.pause(800)
  },
}
export default scene
