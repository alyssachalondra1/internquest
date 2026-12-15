import type { FeatureId } from "../../src/features"
import type { Act } from "../act"
import poster from "./poster"
import status from "./status"
import calendar from "./calendar"
import match from "./match"
import writer from "./writer"
import finder from "./finder"
import groups from "./groups"
import achievements from "./achievements"
import campaign from "./campaign"

/* Each scene starts on the page in `start` and plays its steps. Recording starts
   once the start page has loaded, so no blank page opens the clip. */
export type Scene = { start: string; play: (a: Act) => Promise<void> }

export const SCENES: Record<FeatureId, Scene> = {
  poster,
  status,
  calendar,
  match,
  writer,
  finder,
  groups,
  achievements,
  campaign,
}
