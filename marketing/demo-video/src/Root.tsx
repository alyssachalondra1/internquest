import React from "react"
import { Composition, type CalculateMetadataFunction } from "remotion"
import { FEATURES } from "./features"
import { Combo, LaptopOnly, PhoneOnly, type ClipProps } from "./Compositions"
import { frames, loadClip } from "./footage"

/* Three compositions per feature, all reading the same footage:
     Combo-<id>   1080x1920  laptop + phone on a pastel background (TikTok 9:16)
     Phone-<id>   1080x1920  phone only, transparent
     Laptop-<id>  1920x1280  laptop only, transparent
   Change the background, the taps or the intro in Studio's props panel, or with
   --props when rendering. */
const withFootage: CalculateMetadataFunction<ClipProps> = async ({ props }) => {
  const id = props.feature as (typeof FEATURES)[number]["id"]
  const [phone, laptop] = await Promise.all([loadClip(id, "phone"), loadClip(id, "laptop")])
  const longest = Math.max(phone?.meta.durationSec ?? 0, laptop?.meta.durationSec ?? 0, 3)
  return { props: { ...props, phone, laptop }, durationInFrames: frames(longest + 0.5) }
}

const base = (id: string, title: string, bg: ClipProps["bg"], intro: boolean): ClipProps => ({
  feature: id,
  title,
  phone: null,
  laptop: null,
  pointer: true,
  bg,
  intro,
})

export const RemotionRoot: React.FC = () => (
  <>
    {FEATURES.map((f) => (
      <React.Fragment key={f.id}>
        <Composition
          id={"Combo-" + f.id}
          component={Combo}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={150}
          defaultProps={base(f.id, f.title, "pastel", true)}
          calculateMetadata={withFootage}
        />
        <Composition
          id={"Phone-" + f.id}
          component={PhoneOnly}
          width={1080}
          height={1920}
          fps={30}
          durationInFrames={150}
          defaultProps={base(f.id, f.title, "transparent", false)}
          calculateMetadata={withFootage}
        />
        <Composition
          id={"Laptop-" + f.id}
          component={LaptopOnly}
          width={1920}
          height={1280}
          fps={30}
          durationInFrames={150}
          defaultProps={base(f.id, f.title, "transparent", false)}
          calculateMetadata={withFootage}
        />
      </React.Fragment>
    ))}
  </>
)
