"use server";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { attempt, fail, str, requireViewer, type ActionState } from "@/lib/guard";
import { PROFILE_FIELDS, DEFAULT_VIS, asVis, GENDERS } from "@/lib/profile";
import type { ProfileFields } from "@/db/schema";
import { isMinor } from "@/lib/permissions";
import { checkText } from "@/lib/moderation";
import { getSettings } from "@/lib/settings";
import { openCase } from "@/lib/modqueue";
import { rateLimit } from "@/lib/ratelimit";

/** Save bio, gender and the optional fields. Under-18s' bio changes (and flagged text) wait for a moderator. */
export async function updateMemberProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    if (!(await rateLimit(`profile:${v.id}`, 20, 3600))) fail("Please wait a little before saving again.");
    const bio = str(fd, "bio").slice(0, 600);
    const fields: ProfileFields = {};
    for (const f of PROFILE_FIELDS) {
      let value = str(fd, `f_${f.key}`).slice(0, 120);
      if (f.key === "gender" && !GENDERS.some((g) => g.v === value)) value = "";
      if (f.key === "website" && value && !/^https?:\/\//i.test(value)) value = `https://${value}`;
      if (value) fields[f.key] = { value, vis: asVis(str(fd, `v_${f.key}`), DEFAULT_VIS[f.key]) };
    }
    const gender = fields.gender?.value || null;
    const s = await getSettings();
    const text = [bio, ...Object.values(fields).map((x) => x?.value ?? "")].join(" \n ");
    const chk = checkText(text, s.blockedWords, s.wellbeingWords);
    const minor = isMinor(v.user.birthYear);
    const bioChanged = bio !== v.user.bio;
    const needsReview = bioChanged && (minor || chk.blocked.length > 0 || chk.wellbeing.length > 0);
    if (chk.blocked.length && !bioChanged) fail("Please remove unkind words from your profile.");
    await db.update(schema.users).set({ gender, profileFields: fields, ...(needsReview ? { pendingBio: bio } : { bio, pendingBio: null }) }).where(eq(schema.users.id, v.id));
    if (needsReview) await openCase({ targetType: "profile", targetId: v.id, reason: "profile-change", flags: [...(minor ? ["under-18"] : []), ...chk.blocked.map((b) => `word:${b}`), ...(chk.wellbeing.length ? ["wellbeing"] : [])] });
    refresh();
    return { ok: true, message: needsReview ? "Saved. Your new bio will show after a moderator has looked at it." : "Profile saved." };
  });
}
