/* Official Sloe job groups (owned by support@sloe.my.id). The codes are used on the
   landing page, in promotion, and in invite links /groups?join=CODE. The jobs live
   in the database (group_internships) and are refreshed regularly; see
   docs/growth/official-groups-and-ugc.md. */
export const OFFICIAL_GROUPS = [
  { code: "SLOEFT", name: "Engineering", majors: "Civil, mechanical, electrical, industrial, chemical" },
  { code: "SLOEFEB", name: "Economics & Business", majors: "Accounting, tax, audit, finance, business development" },
  { code: "SLOEFH", name: "Law", majors: "Legal, compliance, contracts, corporate secretary" },
  { code: "SLOEMAGANG", name: "Internships", majors: "Internships and trainee programs across every major" },
] as const

export function groupJoinPath(code: string): string {
  return "/groups?join=" + encodeURIComponent(code)
}
