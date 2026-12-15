import type { Locator, Page } from "playwright"
import type { DeviceId } from "../src/features"
import { BASE_URL, T } from "./config"
import type { Recorder } from "./recorder"

/* Actions that look human on screen and log where the pointer went. */
export type Act = ReturnType<typeof makeAct>

export function makeAct(page: Page, rec: Recorder, device: DeviceId) {
  const mobile = device === "phone"
  let mouse = { x: 760, y: 500 }

  const pause = (ms: number) => page.waitForTimeout(ms)

  async function center(loc: Locator) {
    await loc.scrollIntoViewIfNeeded()
    const box = await loc.boundingBox()
    if (!box) throw new Error("Element has no box: " + loc.toString())
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }

  /* Glide the cursor (laptop) so the click is readable. */
  async function glide(to: { x: number; y: number }) {
    const steps = 18
    for (let i = 1; i <= steps; i++) {
      const k = i / steps
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
      const x = mouse.x + (to.x - mouse.x) * e
      const y = mouse.y + (to.y - mouse.y) * e
      await page.mouse.move(x, y)
      rec.mark("move", x, y)
      await pause(16)
    }
    mouse = to
  }

  async function press(loc: Locator, after = 700) {
    await loc.waitFor({ state: "visible", timeout: 20000 })
    const c = await center(loc)
    if (mobile) {
      rec.mark("tap", c.x, c.y)
      await pause(120)
      await loc.tap()
    } else {
      await glide(c)
      await pause(150)
      rec.mark("click", c.x, c.y)
      await loc.click()
    }
    await pause(after)
  }

  async function type(loc: Locator, text: string, after = 500) {
    await press(loc, 200)
    await loc.fill("")
    await loc.pressSequentially(text, { delay: mobile ? 70 : 55 })
    await pause(after)
  }

  /* Smooth scroll of the page (or a scroll container) by dy CSS pixels. */
  async function scroll(dy: number, ms = 900, selector?: string) {
    // Passed as a string: tsx adds helper names to functions, which the page lacks.
    await page.evaluate(`(async () => {
      const dy = ${JSON.stringify(dy)}, ms = ${JSON.stringify(ms)}, sel = ${JSON.stringify(selector ?? null)};
      const el = sel ? document.querySelector(sel) : null;
      const target = el || document.scrollingElement || document.documentElement;
      const from = target.scrollTop;
      const t0 = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          const k = Math.min(1, (now - t0) / ms);
          const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          target.scrollTop = from + dy * e;
          if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
    })()`)
    await pause(300)
  }

  async function scrollTo(loc: Locator, offset = 120) {
    const box = await loc.boundingBox()
    if (!box) return
    await scroll(box.y - offset)
  }

  /* Open a page with the bottom nav (phone) or the sidebar (laptop) when the link is
     on screen, so the viewer sees how to get there. Otherwise navigate directly. */
  async function nav(href: string) {
    const scope = mobile ? page.locator(".iq-botnav") : page.locator(".iq-sidebar, nav").first()
    const link = scope.locator(`a[href="${href}"]`).first()
    if (await link.isVisible().catch(() => false)) {
      await press(link, 300)
      await page.waitForURL((u) => u.pathname.startsWith(href), { timeout: 60000, waitUntil: "domcontentloaded" })
    } else {
      await page.goto(BASE_URL + href, { waitUntil: "domcontentloaded" })
    }
    await page.waitForLoadState("networkidle").catch(() => {})
    await pause(900)
  }

  /* Button or link by its visible text in the chosen language. */
  const byText = (en: string) => page.getByRole("button", { name: T(en) }).or(page.getByRole("link", { name: T(en) })).first()

  return { page, rec, mobile, pause, press, type, scroll, scrollTo, nav, byText, T, fast: rec.fast.bind(rec) }
}
