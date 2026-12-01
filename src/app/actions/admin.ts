"use server";
import { refresh } from "next/cache";
import { cleanRich } from "@/lib/markdown";
import { db, schema } from "@/db";
import { and, eq, isNull } from "drizzle-orm";
import { attempt, fail, str, bool, requireSuper, requireEnvSuper, requireViewer, requireManage, type ActionState } from "@/lib/guard";
import { setSetting, getSettings, clampMinAge } from "@/lib/settings";
import { saveImage } from "@/lib/uploads";
import { audit } from "@/lib/audit";
import { slugify, validateSlug } from "@/lib/permissions";
import { getRoot } from "@/lib/units";
import { getLanguages } from "@/lib/rosary-server";

const lines = (v: string) => v.split(/[\n,]/).map((s) => s.trim().toLowerCase()).filter(Boolean);

/**
 * Super-admin only: the minimum age at which a member's profile can be shown to anyone else (default 13).
 * Read live on every request, so the change applies straight away everywhere (server-enforced).
 */
export async function setProfileMinAgeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireSuper();
    const raw = str(fd, "profileMinAge");
    if (!/^\d{1,2}$/.test(raw)) fail("Enter a whole number of years between 0 and 99.");
    const next = clampMinAge(Number(raw));
    const before = (await getSettings()).profileMinAge;
    await setSetting("profileMinAge", next, v.id);
    if (fd.has("moderationEscalateHours")) {
      const h = Number(str(fd, "moderationEscalateHours"));
      if (!Number.isFinite(h) || h < 1 || h > 720) fail("Escalation time must be between 1 and 720 hours.");
      await setSetting("moderationEscalateHours", Math.round(h), v.id);
    }
    await audit(v.id, "settings.profile-min-age", { before: { profileMinAge: before }, after: { profileMinAge: next } });
    refresh();
    return { ok: true, message: `Saved. Profiles of members under ${next} are now hidden from everyone else.` };
  });
}

export async function saveSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireSuper();
    const before = await getSettings();
    for (const k of ["siteName", "shortName", "tagline", "heroTitle", "heroSubtitle", "motto", "slogan", "sloganResponse", "anthem", "founded", "secretariat", "nationalPresident", "footerText"] as const) {
      if (fd.has(k)) await setSetting(k, str(fd, k), v.id);
    }
    const hero = await saveImage(fd.get("heroImage") as File | null, "site", 2000);
    if (hero) await setSetting("heroImage", hero, v.id);
    if (bool(fd, "resetHero")) await setSetting("heroImage", "/images/cyon-hero-1600.webp", v.id);
    if (fd.has("blockedWords")) await setSetting("blockedWords", lines(String(fd.get("blockedWords"))), v.id);
    if (fd.has("wellbeingWords")) await setSetting("wellbeingWords", lines(String(fd.get("wellbeingWords"))), v.id);
    if (fd.has("_flags")) {
      await setSetting("prayerWallPublic", bool(fd, "prayerWallPublic"), v.id);
      await setSetting("strictModeration", bool(fd, "strictModeration"), v.id);
    }
    if (fd.has("_ai")) {
      await setSetting("aiEnabled", bool(fd, "aiEnabled"), v.id);
      const budget = Number(str(fd, "aiMonthlyBudgetUsd"));
      if (!Number.isFinite(budget) || budget < 0 || budget > 1000) fail("Budget must be between 0 and 1000 USD.");
      await setSetting("aiMonthlyBudgetUsd", budget, v.id);
      const cps = Number(str(fd, "aiCostPerSecondUsd"));
      if (Number.isFinite(cps) && cps > 0) await setSetting("aiCostPerSecondUsd", cps, v.id);
      const tts: Record<string, string> = {};
      for (const l of await getLanguages(true)) if (fd.has(`tts_${l.code}`)) tts[l.code] = str(fd, `tts_${l.code}`);
      await setSetting("models", { moderation: str(fd, "modelModeration"), translate: str(fd, "modelTranslate"), altText: str(fd, "modelAltText"), search: str(fd, "modelSearch"), tts }, v.id);
    }
    await audit(v.id, "settings.update", { before: { siteName: before.siteName, tagline: before.tagline } });
    refresh();
    return { ok: true, message: "Settings saved." };
  });
}

export async function recordBackupAction(fd: FormData) {
  const v = await requireEnvSuper();
  const when = str(fd, "date");
  const d = when ? new Date(`${when}T12:00:00+01:00`) : new Date();
  await setSetting("lastBackupAt", d.toISOString(), v.id);
  await audit(v.id, "backup.recorded", { after: { at: d.toISOString() } });
  refresh();
}

export async function saveInterestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const root = await getRoot();
    await requireManage(root.id); // national admins edit interests
    const id = str(fd, "id");
    const name = str(fd, "name");
    if (!name) fail("Name is required.");
    const cover = await saveImage(fd.get("cover") as File | null, "interests");
    const values = { name, summary: str(fd, "summary"), body: cleanRich(String(fd.get("body") ?? "")), ...(fd.has("icon") ? { icon: str(fd, "icon") || null } : {}) };
    if (id) {
      const [cur] = await db.select().from(schema.interests).where(eq(schema.interests.id, id));
      await db.update(schema.interests).set({ ...values, coverImage: bool(fd, "removeCover") ? null : cover ?? cur?.coverImage ?? null, ...(fd.has("_enabled") ? { enabled: bool(fd, "enabled") } : {}) }).where(eq(schema.interests.id, id));
    } else {
      if (!v.isSuperAdmin) fail("Only the super-admin adds new interests.");
      const slug = str(fd, "slug") || slugify(name);
      const e = validateSlug(slug); if (e) fail(e);
      await db.insert(schema.interests).values({ ...values, slug, coverImage: cover, enabled: true, sortOrder: 99 });
    }
    await audit(v.id, id ? "interest.update" : "interest.create", { targetType: "interest", targetId: id || name, after: values });
    refresh();
    return { ok: true, message: "Saved." };
  });
}

export async function toggleInterestAction(fd: FormData) {
  const v = await requireSuper();
  await db.update(schema.interests).set({ enabled: bool(fd, "enabled") }).where(eq(schema.interests.id, str(fd, "id")));
  await audit(v.id, "interest.toggle", { targetType: "interest", targetId: str(fd, "id"), after: { enabled: bool(fd, "enabled") } });
  refresh();
}

export async function addResourceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const root = await getRoot();
    const { viewer } = await requireManage(str(fd, "unitId") || root.id);
    const title = str(fd, "title");
    const url = str(fd, "url");
    if (!title) fail("Title is required.");
    if (url && !/^https?:\/\//.test(url)) fail("Links must start with http:// or https://");
    await db.insert(schema.interestResources).values({ interestId: str(fd, "interestId"), unitId: str(fd, "unitId") || root.id, title, url: url || null, description: str(fd, "description") || null, createdBy: viewer.id });
    refresh();
    return { ok: true, message: "Resource added." };
  });
}

export async function deleteResourceAction(fd: FormData) {
  const [r] = await db.select().from(schema.interestResources).where(eq(schema.interestResources.id, str(fd, "id")));
  if (!r) return;
  await requireManage(r.unitId!);
  await db.delete(schema.interestResources).where(eq(schema.interestResources.id, r.id));
  refresh();
}

export async function markNotificationsReadAction() {
  const v = await requireViewer();
  await db.update(schema.notifications).set({ readAt: new Date() }).where(and(eq(schema.notifications.userId, v.id), isNull(schema.notifications.readAt)));
  refresh();
}

export async function setUserStatusAction(fd: FormData) {
  const v = await requireSuper();
  const id = str(fd, "userId");
  const status = str(fd, "status") as "pending" | "verified" | "suspended";
  if (!["pending", "verified", "suspended"].includes(status) || id === v.id) return;
  await db.update(schema.users).set({ status }).where(eq(schema.users.id, id));
  if (status === "suspended") await db.delete(schema.sessions).where(eq(schema.sessions.userId, id));
  await audit(v.id, `user.${status}`, { targetType: "user", targetId: id });
  refresh();
}
