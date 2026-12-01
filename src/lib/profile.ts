/** Member profile fields and per-field privacy. Pure. */
import type { FieldVisibility, ProfileFields } from "@/db/schema";

export const PROFILE_FIELDS = [
  { key: "gender", label: "Gender", placeholder: "" },
  { key: "location", label: "Town / city", placeholder: "e.g. Enugu" },
  { key: "school", label: "School", placeholder: "e.g. UNN" },
  { key: "occupation", label: "Work or study", placeholder: "e.g. Nursing student" },
  { key: "interests", label: "Interests", placeholder: "e.g. football, choir, coding" },
  { key: "website", label: "Website or social link", placeholder: "https://…" },
  { key: "email", label: "Contact email", placeholder: "you@example.com" },
  { key: "phone", label: "Contact phone", placeholder: "0803 123 4567" },
] as const;
export type ProfileFieldKey = (typeof PROFILE_FIELDS)[number]["key"];
export const GENDERS = [{ v: "", label: "Prefer not to say" }, { v: "female", label: "Female" }, { v: "male", label: "Male" }] as const;

/** Defaults: contact details private, everything else members-only. */
export const DEFAULT_VIS: Record<ProfileFieldKey, FieldVisibility> = { gender: "members", location: "members", school: "members", occupation: "members", interests: "members", website: "members", email: "private", phone: "private" };
export const VIS_LABEL: Record<FieldVisibility, string> = { public: "Everyone", members: "Signed-in members", private: "Only me" };

export const asVis = (v: unknown, d: FieldVisibility): FieldVisibility => (v === "public" || v === "members" || v === "private" ? v : d);

/** Can this viewer see a field? `self` always can; "members" means any signed-in member. */
export function fieldVisible(vis: FieldVisibility, rel: { self: boolean; signedIn: boolean }): boolean {
  if (rel.self) return true;
  if (vis === "public") return true;
  if (vis === "members") return rel.signedIn;
  return false;
}

/** The fields a viewer may see, in display order. Members under 18 never show contact fields to others. */
export function visibleFields(fields: ProfileFields, rel: { self: boolean; signedIn: boolean; subjectIsMinor: boolean }): { key: ProfileFieldKey; label: string; value: string }[] {
  const out: { key: ProfileFieldKey; label: string; value: string }[] = [];
  for (const f of PROFILE_FIELDS) {
    const entry = fields[f.key];
    if (!entry?.value) continue;
    if (!rel.self && rel.subjectIsMinor && (f.key === "email" || f.key === "phone" || f.key === "website")) continue;
    if (!fieldVisible(entry.vis, rel)) continue;
    const value = f.key === "gender" ? (GENDERS.find((g) => g.v === entry.value)?.label ?? "") : entry.value;
    if (value) out.push({ key: f.key, label: f.label, value });
  }
  return out;
}
