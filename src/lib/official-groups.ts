/* Official Sloe job groups (owned by support@sloe.my.id). Openings in Indonesia only,
   meant for job seekers in Indonesia. The codes are used on the
   landing page, in promotion, and in invite links /groups?join=CODE. The jobs live
   in the database (group_internships) and are refreshed regularly; see
   docs/growth/official-groups-and-ugc.md. */
export const OFFICIAL_GROUPS = [
  { code: "SLOEFT", name: "Engineering", majors: "Civil, mechanical, electrical, industrial, chemical" },
  { code: "SLOEFEB", name: "Economics & Business", majors: "Accounting, tax, audit, finance, business development" },
  { code: "SLOEFH", name: "Law", majors: "Legal, compliance, contracts, corporate secretary" },
  { code: "SLOEMAGANG", name: "Internships", majors: "Internships and trainee programs across every major" },
] as const

/* Owner of the official groups (support@sloe.my.id). Same id as sloe_official_owner() in 0015. */
export const OFFICIAL_OWNER_ID = "46804555-d5d4-4668-b93c-279a97f7474c"

/* Official groups only carry openings located in Indonesia, for people job hunting there. */
export const OFFICIAL_GROUPS_REGION = "Indonesia"

export function groupJoinPath(code: string): string {
  return "/groups?join=" + encodeURIComponent(code)
}
