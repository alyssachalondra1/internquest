import type { Scene } from "./index"

const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    await a.pause(1500)
    if (a.mobile) {
      // Achievements is not in the phone's bottom bar: open it from the profile.
      await a.press(a.page.locator(".iq-topbar__av").first(), 600)
      await a.page.goto(a.page.url().replace(/\/profile.*/, "/achievements"), { waitUntil: "domcontentloaded" })
    } else {
      await a.nav("/achievements")
    }
    await a.page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1500)
    await a.scroll(a.mobile ? 600 : 380, 1500)
    await a.pause(1200)
    await a.scroll(a.mobile ? 600 : 380, 1500)
    await a.pause(1500)
  },
}
export default scene
