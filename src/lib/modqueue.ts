/**
 * Moderation queue. Every held, reported or AI-flagged item (and every profile change waiting for review)
 * gets one open case. A person always decides; nothing here publishes or deletes on its own except the
 * "three reports hides an item until reviewed" safety rule.
 *
 * Routing: group content goes to the group's admins/moderators first ("group" level); everything else
 * to the admins of the unit it belongs to (and anyone above them). Escalation moves a case one step up:
 * group -> the group's unit -> parent unit -> ... -> national. It happens by hand ("Escalate") or after
 * `moderationEscalateHours` (default 48) without a decision (hourly job).
 */
import { db, schema } from "@/db";
import { and, eq, inArray, sql, lt, isNull, or, desc } from "drizzle-orm";
import type { Viewer } from "@/lib/auth";
import { canManageUnit } from "@/lib/permissions";
import { notifyUnit, notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { REPORTS_TO_HIDE } from "@/lib/moderation";
import { getSettings } from "@/lib/settings";
import { pathIds } from "@/lib/units";
import { parentPath as parentPathOf } from "@/lib/permissions";

export const TARGET_TYPES = ["profile", "group_post", "comment", "news", "photo", "prayer", "group_message"] as const;
export type TargetType = (typeof TARGET_TYPES)[number];
export const TARGET_LABEL: Record<TargetType, string> = {
  profile: "Profile", group_post: "Group post", comment: "Comment", news: "News", photo: "Gallery photo", prayer: "Prayer request", group_message: "Group chat message",
};
export const DECISIONS = ["approve", "hide", "remove", "warn", "suspend", "dismiss"] as const;
export type Decision = (typeof DECISIONS)[number];
export type Case = typeof schema.moderationCases.$inferSelect;

export type Located = { unitId: string; groupId: string | null; authorId: string | null; preview: string };

/** Where a piece of content lives and who wrote it. */
export async function locate(type: TargetType, id: string): Promise<Located | null> {
  const cut = (s: string | null | undefined) => (s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 400);
  switch (type) {
    case "comment": {
      const [c] = await db.select().from(schema.comments).where(eq(schema.comments.id, id));
      if (!c) return null;
      let groupId: string | null = null;
      if (c.targetType === "group_post") { const [p] = await db.select({ g: schema.groupPosts.groupId }).from(schema.groupPosts).where(eq(schema.groupPosts.id, c.targetId)); groupId = p?.g ?? null; }
      return { unitId: c.unitId, groupId, authorId: c.authorId, preview: cut(c.body) };
    }
    case "prayer": {
      const [p] = await db.select().from(schema.prayerRequests).where(eq(schema.prayerRequests.id, id));
      return p ? { unitId: p.unitId, groupId: null, authorId: p.authorId, preview: cut(p.body) } : null;
    }
    case "news": {
      const [p] = await db.select().from(schema.posts).where(eq(schema.posts.id, id));
      return p ? { unitId: p.unitId, groupId: null, authorId: p.authorId, preview: cut(`${p.title}: ${p.body}`) } : null;
    }
    case "photo": {
      const [p] = await db.select().from(schema.photos).where(eq(schema.photos.id, id));
      return p ? { unitId: p.unitId, groupId: null, authorId: p.uploadedBy, preview: p.caption || p.altText || "Photo" } : null;
    }
    case "group_post": {
      const [r] = await db.select({ p: schema.groupPosts, unitId: schema.groups.unitId }).from(schema.groupPosts).innerJoin(schema.groups, eq(schema.groups.id, schema.groupPosts.groupId)).where(eq(schema.groupPosts.id, id));
      return r ? { unitId: r.unitId, groupId: r.p.groupId, authorId: r.p.authorId, preview: cut(r.p.body) } : null;
    }
    case "group_message": {
      const [r] = await db.select({ m: schema.groupMessages, unitId: schema.groups.unitId }).from(schema.groupMessages).innerJoin(schema.groups, eq(schema.groups.id, schema.groupMessages.groupId)).where(eq(schema.groupMessages.id, id));
      return r ? { unitId: r.unitId, groupId: r.m.groupId, authorId: r.m.authorId, preview: cut(r.m.body) } : null;
    }
    case "profile": {
      const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id));
      if (!u) return null;
      return { unitId: await homeUnitId(u.id), groupId: null, authorId: u.id, preview: cut([u.displayName, u.pendingBio ?? u.bio].filter(Boolean).join(": ")) };
    }
  }
}

/** A member's primary (or first approved, else any) membership unit; the national unit if none. */
export async function homeUnitId(userId: string): Promise<string> {
  const ms = await db.select({ unitId: schema.memberships.unitId, primary: schema.memberships.isPrimary, status: schema.memberships.status }).from(schema.memberships).where(eq(schema.memberships.userId, userId));
  const best = ms.find((m) => m.status === "approved" && m.primary) ?? ms.find((m) => m.status === "approved") ?? ms[0];
  if (best) return best.unitId;
  const [root] = await db.select({ id: schema.units.id }).from(schema.units).where(eq(schema.units.level, "national")).limit(1);
  return root.id;
}

/** Open (or add to) the case for an item, and tell whoever decides. */
export async function openCase(o: { targetType: TargetType; targetId: string; reason: string; flags?: string[]; report?: boolean; located?: Located | null }): Promise<Case | null> {
  const loc = o.located ?? (await locate(o.targetType, o.targetId));
  if (!loc) return null;
  const [existing] = await db.select().from(schema.moderationCases).where(and(eq(schema.moderationCases.targetType, o.targetType), eq(schema.moderationCases.targetId, o.targetId), eq(schema.moderationCases.status, "open")));
  if (existing) {
    const flags = [...new Set([...existing.flags, ...(o.flags ?? [])])];
    const [c] = await db.update(schema.moderationCases).set({ flags, preview: loc.preview || existing.preview, reportCount: existing.reportCount + (o.report ? 1 : 0) }).where(eq(schema.moderationCases.id, existing.id)).returning();
    return c;
  }
  const [c] = await db.insert(schema.moderationCases).values({
    targetType: o.targetType, targetId: o.targetId, subjectUserId: loc.authorId, unitId: loc.unitId, groupId: loc.groupId,
    level: loc.groupId ? "group" : "unit", routeUnitId: loc.unitId, reason: o.reason, flags: o.flags ?? [], reportCount: o.report ? 1 : 0, preview: loc.preview,
  }).onConflictDoNothing().returning();
  if (c) await tellDeciders(c, o.report ? "Something was reported" : `${TARGET_LABEL[o.targetType]} waiting for review`);
  return c ?? null;
}

async function groupModeratorIds(groupId: string): Promise<string[]> {
  const rows = await db.select({ id: schema.groupMembers.userId }).from(schema.groupMembers)
    .where(and(eq(schema.groupMembers.groupId, groupId), eq(schema.groupMembers.status, "active"), inArray(schema.groupMembers.role, ["admin", "moderator"])));
  return rows.map((r) => r.id);
}

async function tellDeciders(c: Case, title: string) {
  const wellbeing = c.flags.includes("wellbeing");
  if (c.level === "group" && c.groupId) {
    const ids = await groupModeratorIds(c.groupId);
    if (ids.length) return notifyUsers(ids, { kind: "moderation", title, link: "/moderation" });
  }
  await notifyUnit(c.routeUnitId, { kind: wellbeing ? "wellbeing" : "moderation", title, link: "/moderation" }, { includeCarers: wellbeing });
}

/** Is the viewer a group admin or moderator of this group? */
export async function isGroupModerator(viewerId: string, groupId: string): Promise<boolean> {
  const [m] = await db.select({ role: schema.groupMembers.role }).from(schema.groupMembers)
    .where(and(eq(schema.groupMembers.groupId, groupId), eq(schema.groupMembers.userId, viewerId), eq(schema.groupMembers.status, "active")));
  return !!m && (m.role === "admin" || m.role === "moderator");
}

/** Who may decide a case: admins of its route unit or above (incl. super-admins), or the group's moderators while it is at group level. */
export async function canDecide(v: Viewer | null, c: Case): Promise<boolean> {
  if (!v || v.status === "suspended") return false;
  if (c.subjectUserId === v.id && !v.isSuperAdmin) return false; // nobody judges their own content
  const [route] = await db.select({ path: schema.units.path }).from(schema.units).where(eq(schema.units.id, c.routeUnitId));
  if (route && canManageUnit(v, route)) return true;
  if (c.level === "group" && c.groupId) return isGroupModerator(v.id, c.groupId);
  return false;
}

/** Open cases this viewer can decide, newest and most-reported first. */
export async function casesFor(v: Viewer, opts: { status?: "open" | "resolved"; limit?: number } = {}): Promise<Case[]> {
  const status = opts.status ?? "open";
  const modGroups = (await db.select({ id: schema.groupMembers.groupId }).from(schema.groupMembers)
    .where(and(eq(schema.groupMembers.userId, v.id), eq(schema.groupMembers.status, "active"), inArray(schema.groupMembers.role, ["admin", "moderator"])))).map((r) => r.id);
  const conds = [];
  if (v.isSuperAdmin) conds.push(sql`true`);
  else {
    for (const p of v.adminPaths) conds.push(sql`${schema.moderationCases.routeUnitId} in (select id from ${schema.units} where ${schema.units.path} like ${p + "%"})`);
    if (modGroups.length) conds.push(and(eq(schema.moderationCases.level, "group"), inArray(schema.moderationCases.groupId, modGroups)));
  }
  if (!conds.length) return [];
  const rows = await db.select().from(schema.moderationCases).where(and(eq(schema.moderationCases.status, status), or(...conds)))
    .orderBy(desc(sql`${schema.moderationCases.flags} ? 'wellbeing'`), desc(schema.moderationCases.reportCount), desc(schema.moderationCases.createdAt)).limit(opts.limit ?? 200);
  return rows.filter((c) => v.isSuperAdmin || c.subjectUserId !== v.id);
}

type ContentState = "visible" | "hidden" | "removed";

/** Put the underlying item into a state. Returns the previous state for the audit log. */
export async function setContentState(type: TargetType, id: string, state: ContentState): Promise<unknown> {
  switch (type) {
    case "comment": case "prayer": case "group_post": {
      const t = type === "comment" ? schema.comments : type === "prayer" ? schema.prayerRequests : schema.groupPosts;
      const [before] = await db.select({ status: t.status }).from(t).where(eq(t.id, id));
      await db.update(t).set({ status: state === "visible" ? "visible" : state === "hidden" ? "held" : "removed" }).where(eq(t.id, id));
      return before;
    }
    case "news": {
      const [before] = await db.select({ status: schema.posts.status }).from(schema.posts).where(eq(schema.posts.id, id));
      await db.update(schema.posts).set({ status: state === "visible" ? "published" : state }).where(eq(schema.posts.id, id));
      return before;
    }
    case "photo": {
      const [before] = await db.select({ status: schema.photos.status }).from(schema.photos).where(eq(schema.photos.id, id));
      await db.update(schema.photos).set({ status: state === "visible" ? "published" : "rejected" }).where(eq(schema.photos.id, id));
      return before;
    }
    case "group_message": {
      const [before] = await db.select({ deletedAt: schema.groupMessages.deletedAt }).from(schema.groupMessages).where(eq(schema.groupMessages.id, id));
      await db.update(schema.groupMessages).set({ deletedAt: state === "visible" ? null : new Date(), updatedAt: new Date() }).where(eq(schema.groupMessages.id, id));
      return before;
    }
    case "profile": {
      const [u] = await db.select().from(schema.users).where(eq(schema.users.id, id));
      if (!u) return null;
      const before = { bio: u.bio, avatarImage: u.avatarImage, pendingBio: u.pendingBio, pendingAvatar: u.pendingAvatar, profileHidden: u.profileHidden };
      if (state === "visible") {
        await db.update(schema.users).set({ bio: u.pendingBio ?? u.bio, avatarImage: u.pendingAvatar ?? u.avatarImage, pendingBio: null, pendingAvatar: null, profileHidden: false }).where(eq(schema.users.id, id));
      } else if (state === "hidden") {
        await db.update(schema.users).set({ pendingBio: null, pendingAvatar: null, profileHidden: true }).where(eq(schema.users.id, id));
      } else {
        await db.update(schema.users).set({ bio: "", avatarImage: null, pendingBio: null, pendingAvatar: null }).where(eq(schema.users.id, id));
      }
      return before;
    }
  }
}

/** A moderator's decision on a case. Records the audit log, sanctions and tells the member. */
export async function decide(v: Viewer, caseId: string, decision: Decision, opts: { reason?: string; days?: number } = {}): Promise<{ ok: boolean; error?: string }> {
  const [c] = await db.select().from(schema.moderationCases).where(eq(schema.moderationCases.id, caseId));
  if (!c) return { ok: false, error: "Case not found." };
  if (c.status !== "open") return { ok: false, error: "This case is already closed." };
  if (!(await canDecide(v, c))) return { ok: false, error: "You can't decide this case." };
  const type = c.targetType as TargetType;
  const reason = (opts.reason ?? "").slice(0, 300);
  let before: unknown = null;
  if (decision === "approve") before = await setContentState(type, c.targetId, "visible");
  if (decision === "hide" || decision === "warn") before = await setContentState(type, c.targetId, "hidden");
  if (decision === "remove" || decision === "suspend") before = await setContentState(type, c.targetId, "removed");
  if ((decision === "warn" || decision === "suspend") && c.subjectUserId) {
    const days = Math.max(1, Math.min(365, Math.round(opts.days ?? 7)));
    const until = decision === "suspend" ? new Date(Date.now() + days * 86_400_000) : null;
    await db.insert(schema.memberSanctions).values({ userId: c.subjectUserId, kind: decision, reason, caseId: c.id, unitId: c.unitId, groupId: c.groupId, until, byId: v.id });
    if (decision === "warn") {
      await db.update(schema.users).set({ warningCount: sql`${schema.users.warningCount} + 1` }).where(eq(schema.users.id, c.subjectUserId));
      await notifyUsers([c.subjectUserId], { kind: "moderation", title: "A moderator sent you a warning", body: reason || "Something you shared broke our community guidelines and was hidden. Please be kind and keep everyone safe.", link: "/account" });
    } else {
      await db.update(schema.users).set({ status: "suspended", suspendedUntil: until }).where(eq(schema.users.id, c.subjectUserId));
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, c.subjectUserId));
    }
  }
  await db.update(schema.moderationCases).set({ status: "resolved", resolution: decision, resolvedBy: v.id, resolvedAt: new Date() }).where(eq(schema.moderationCases.id, c.id));
  await db.update(schema.reports).set({ resolved: true }).where(and(eq(schema.reports.targetType, type), eq(schema.reports.targetId, c.targetId)));
  await audit(v.id, `mod.${decision}`, { unitId: c.unitId, targetType: type, targetId: c.targetId, before, after: { caseId: c.id, reason: reason || undefined, days: decision === "suspend" ? opts.days ?? 7 : undefined } });
  return { ok: true };
}

/** Move a case one step up. Returns false at the top (national). */
export async function escalate(c: Case, by: string | null, now = new Date()): Promise<boolean> {
  let level = c.level; let route = c.routeUnitId;
  if (c.level === "group") level = "unit";
  else {
    const [u] = await db.select({ path: schema.units.path }).from(schema.units).where(eq(schema.units.id, c.routeUnitId));
    const pp = u ? parentPathOf(u.path) : null;
    if (!pp) return false;
    route = pathIds(pp).at(-1)!;
  }
  await db.update(schema.moderationCases).set({ level, routeUnitId: route, escalatedAt: now }).where(eq(schema.moderationCases.id, c.id));
  await audit(by, "mod.escalate", { unitId: route, targetType: c.targetType, targetId: c.targetId, before: { level: c.level, routeUnitId: c.routeUnitId }, after: { level, routeUnitId: route } });
  const fresh = { ...c, level, routeUnitId: route };
  await tellDeciders(fresh, "A moderation case was escalated to you");
  return true;
}

/** Hourly: cases nobody decided within the window move up one level (and the clock restarts). */
export async function escalateStaleCases(now = new Date()): Promise<number> {
  const hours = Number((await getSettings()).moderationEscalateHours ?? 48) || 48;
  const cutoff = new Date(now.getTime() - hours * 3_600_000);
  const stale = await db.select().from(schema.moderationCases).where(and(eq(schema.moderationCases.status, "open"),
    or(and(isNull(schema.moderationCases.escalatedAt), lt(schema.moderationCases.createdAt, cutoff)), lt(schema.moderationCases.escalatedAt, cutoff))));
  let moved = 0;
  for (const c of stale) if (await escalate(c, null, now)) moved++;
  // Lift suspensions that have run out.
  await db.update(schema.users).set({ status: "verified", suspendedUntil: null }).where(and(eq(schema.users.status, "suspended"), lt(schema.users.suspendedUntil, now)));
  return moved;
}

export async function openCaseCount(v: Viewer): Promise<number> {
  return (await casesFor(v, { limit: 500 })).length;
}




/**
 * A member reports something: one report per member and item, a case for the right moderators,
 * and after REPORTS_TO_HIDE reports the item is hidden (logged) until someone decides.
 */
export async function fileReport(reporterId: string, targetType: TargetType, targetId: string, reason: string | null): Promise<"filed" | "duplicate" | "gone"> {
  const ins = await db.insert(schema.reports).values({ targetType, targetId, reporterId, reason }).onConflictDoNothing().returning();
  if (!ins.length) return "duplicate";
  const c = await openCase({ targetType, targetId, reason: "report", report: true, flags: reason ? [`report:${reason.slice(0, 40)}`] : [] });
  if (!c) return "gone";
  const counted = { comment: schema.comments, prayer: schema.prayerRequests, group_post: schema.groupPosts, news: schema.posts, photo: schema.photos } as const;
  const t = counted[targetType as keyof typeof counted];
  if (t) {
    const [row] = await db.update(t).set({ reportCount: sql`${t.reportCount} + 1` }).where(eq(t.id, targetId)).returning({ n: t.reportCount });
    if (row && row.n >= REPORTS_TO_HIDE) {
      await setContentState(targetType, targetId, "hidden");
      await audit(null, "mod.auto-hide", { unitId: c.unitId, targetType, targetId, after: { reports: row.n } });
    }
  }
  return "filed";
}
