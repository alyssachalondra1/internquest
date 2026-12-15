import { staticFile } from "remotion"
import type { DeviceId, FeatureId, FootageMeta } from "./features"

export const FPS = 30

export type Clip = { src: string; meta: FootageMeta } | null

/* Reads public/footage/<feature>/<device>.json. null when the clip has not been recorded. */
export async function loadClip(feature: FeatureId, device: DeviceId): Promise<Clip> {
  try {
    const res = await fetch(staticFile(`footage/${feature}/${device}.json`))
    if (!res.ok) return null
    const meta = (await res.json()) as FootageMeta
    return { src: staticFile(`footage/${feature}/${device}.mp4`), meta }
  } catch {
    return null
  }
}

export const frames = (sec: number) => Math.max(1, Math.ceil(sec * FPS))
