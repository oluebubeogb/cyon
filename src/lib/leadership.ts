/** Unit leadership: a chaplain, a patron and a matron (adult carers), plus elected executives. */
export const LEADER_ROLES = ["chaplain", "patron", "matron", "executive"] as const;
export type LeaderRole = (typeof LEADER_ROLES)[number];
export const ROLE_LABEL: Record<LeaderRole, string> = { chaplain: "Chaplain", patron: "Patron", matron: "Matron", executive: "Executive" };
/** Default titles in the add form. */
export const ROLE_TITLE: Record<LeaderRole, string> = { chaplain: "Rev. Fr.", patron: "Mr", matron: "Mrs", executive: "President" };
/** Suggested offices for elected executives (any title can be typed). */
export const EXECUTIVE_OFFICES = ["President", "Vice President", "Secretary", "Assistant Secretary", "Financial Secretary", "Treasurer", "Public Relations Officer", "Welfare Officer", "Provost", "Organiser", "Ex-officio"];
export const asRole = (v: string): LeaderRole => (LEADER_ROLES as readonly string[]).includes(v) ? (v as LeaderRole) : "chaplain";
/** The label shown above a leader's name: the office for executives, else the role. */
export function leaderHeading(c: { role: LeaderRole; title: string | null }) {
  return c.role === "executive" ? (c.title || "Executive") : ROLE_LABEL[c.role];
}
/** Name line: executives' title is their office, so it isn't repeated before the name. */
export function leaderName(c: { role: LeaderRole; title: string | null; name: string }) {
  return c.role === "executive" ? c.name : [c.title, c.name].filter(Boolean).join(" ");
}
