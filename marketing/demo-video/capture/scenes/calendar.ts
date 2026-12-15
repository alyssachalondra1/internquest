import type { Scene } from "./index"

const scene: Scene = {
  start: "/dashboard",
  async play(a) {
    await a.pause(1000)
    await a.nav("/calendar")
    await a.pause(1500)
    await a.scroll(a.mobile ? 650 : 420, 1600)
    await a.pause(1200)
    await a.scroll(a.mobile ? 600 : 400, 1400)
    await a.pause(1500)
    await a.scroll(-(a.mobile ? 1250 : 820), 1400)
    await a.pause(800)
  },
}
export default scene
