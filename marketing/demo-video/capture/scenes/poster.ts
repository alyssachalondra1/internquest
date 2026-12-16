import path from "node:path"
import type { Scene } from "./index"

/* Screenshot of a job poster becomes a job in the list. Uses capture/assets/poster.png
   (a made-up company). Uses one AI poster read on the demo account. */
const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    const { page, T } = a
    await a.pause(1200)
    // The Add job button in the top bar (only the icon shows on a phone).
    await a.press(page.locator(".iq-topbar .iq-btn--primary").first(), 900)
    const chooser = page.waitForEvent("filechooser")
    await a.press(page.locator(".iq-method").first(), 100)
    await (await chooser).setFiles(path.join(import.meta.dirname, "..", "assets", "poster.png"))
    // AI reads the poster: shown fast.
    await a.fast(() => page.getByText(new RegExp(T("Review & Save") + "|" + T("Confirm the details"))).first().waitFor({ timeout: 120000 }))
    await a.pause(1500)
    await a.scroll(a.mobile ? 520 : 300, 1200, ".iq-modal")
    await a.pause(800)
    await a.press(page.locator(".iq-modal .iq-btn--primary").last(), 300)
    await a.fast(() => page.getByText(T("Job added!")).first().waitFor({ timeout: 60000 }))
    await a.pause(1800)
    // Open the saved job. On some phone runs the success card was gone by now, so fall
    // back to the list and the new card instead of waiting for a button that is not there.
    const view = page.getByRole("button", { name: T("View internship") }).first()
    if (await view.isVisible().catch(() => false)) {
      await a.press(view, 300)
    } else {
      await a.nav("/internships")
      await a.pause(900)
      await a.press(page.locator(".iq-tab").filter({ hasText: T("All") }).first(), 600)
      await a.press(page.locator(".iq-icard").filter({ hasText: "Kopi Senja" }).first(), 300)
    }
    await page.waitForURL(/\/internships\//, { timeout: 60000, waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle").catch(() => {})
    await a.pause(1500)
    await a.scroll(a.mobile ? 600 : 400, 1400)
    await a.pause(1200)
  },
}
export default scene
