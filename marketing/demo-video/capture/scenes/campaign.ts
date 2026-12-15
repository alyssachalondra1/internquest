import type { Scene } from "./index"

/* The creator campaign card in Profile, then the Group Creator Program panel on the
   demo account's own group (DEMOTI). */
const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    const { page } = a
    await a.pause(1000)
    await a.press(page.locator(".iq-topbar__av").first(), 300)
    await page.waitForURL(/\/profile/, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1000)
    const card = page.locator("#campaign")
    await a.scrollTo(card, 90)
    await a.pause(2500)
    await a.scroll(a.mobile ? 500 : 300, 1400)
    await a.pause(1200)
    await a.nav("/groups")
    await a.press(page.locator(".iq-icard").filter({ hasText: "Loker Anak TI 2026" }).first(), 300)
    await page.waitForURL(/\/groups\//, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1000)
    await a.scrollTo(page.locator("#creator-program"), 90)
    await a.pause(3000)
  },
}
export default scene
