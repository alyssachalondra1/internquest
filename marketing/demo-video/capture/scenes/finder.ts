import type { Scene } from "./index"

/* Job Finder (beta): live search for open roles. One AI action. */
const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    const { page, T } = a
    await a.pause(1000)
    await a.press(page.locator(`.iq-topbar button[title="${T("Find internships with AI")}"]`).first(), 900)
    const chips = page.locator(".iq-modal .iq-chip").filter({ hasNotText: T("BETA") })
    await a.press(chips.nth(0), 400)
    await a.press(chips.nth(2), 500)
    const major = page.locator(".iq-modal input.iq-input").first()
    await a.type(major, "Teknik Industri", 600)
    await a.scroll(a.mobile ? 420 : 260, 1000, ".iq-modal")
    await a.press(page.locator(".iq-modal .iq-btn--primary.iq-btn--block").first(), 200)
    await a.fast(() =>
      page
        .locator('.iq-modal input[type="checkbox"]')
        .first()
        .or(page.getByText(T("No matching open roles found yet.")))
        .waitFor({ timeout: 180000 }),
    )
    await a.pause(1500)
    await a.scroll(a.mobile ? 700 : 450, 2000, ".iq-modal")
    await a.pause(1500)
  },
}
export default scene
