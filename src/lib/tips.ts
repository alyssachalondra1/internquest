/* Sloe tips shown while waiting (page changes, AI at work). Keep them true to the
   features that exist right now. */
export const SLOE_TIPS: string[] = [
  "Screenshot a job poster and paste it into Add job. Sloe fills in the company, role and closing date.",
  "Set a closing date on every job. Anything closing within 3 days shows up first on your dashboard.",
  "Check your CV match score before you apply. You can add the missing keywords to your CV right away.",
  "Upload your CV once in Profile. Match scores, cover letters and HR emails all read from it.",
  "Job hunting in Indonesia? Join an official job group with SLOEFT, SLOEFEB, SLOEFH or SLOEMAGANG from the Groups menu.",
  "In a group, search by role or company and filter by major, city or company type before saving to your tracker.",
  "Move a job to Applied once you send it. You earn XP and keep your streak alive.",
  "Open Sloe every day to keep your streak. The 7 Day Streak badge is waiting.",
  "Free accounts get 3 AI actions a day, refilled at midnight WIB. Spend them on the roles you want most.",
  "Post about using Sloe on TikTok, IG or X. Pass 2,000 views and claim 1 month of Sloe Plus from Profile.",
  "Start a group with friends from your major and share the code. One person finds a role, everyone can save it.",
  "Tick the document checklist on each job so nothing gets left behind when you apply.",
  "A Sloe cover letter draft is a starting point. Add one real story of your own to make it personal.",
]

/** Urutan acak yang stabil per sesi, supaya tips tidak selalu mulai dari yang sama. */
export function tipStart(): number {
  return Math.floor(Math.random() * SLOE_TIPS.length)
}
