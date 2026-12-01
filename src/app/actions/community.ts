"use server";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { and, eq, sql } from "drizzle-orm";
import { attempt, fail, str, bool, requireVerified, requireViewer, type ActionState } from "@/lib/guard";
import { canManageUnit, isMinor } from "@/lib/permissions";
import { checkText, initialStatus, flagsFor } from "@/lib/moderation";
import { getSettings } from "@/lib/settings";
import { aiAvailable } from "@/lib/ai";
import { enqueue } from "@/lib/queue";
import { notifyUsers } from "@/lib/notify";
import { getUnit, getChain } from "@/lib/units";
import { rateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { openCase, fileReport, decide, escalate, canDecide, TARGET_TYPES, DECISIONS, type TargetType, type Decision } from "@/lib/modqueue";

export async function screen(text: string, birthYear: number | null) {
  const s = await getSettings();
  const check = checkText(text, s.blockedWords, s.wellbeingWords);
  const minor = isMinor(birthYear);
  const ai = await aiAvailable();
  return { status: initialStatus({ isMinor: minor, check, aiAvailable: ai, strict: s.strictModeration }), flags: flagsFor(check, minor), wellbeing: check.wellbeing.length > 0, ai };
}

const TARGETS = { post: schema.posts, event: schema.events, album: schema.albums } as const;

/** Comments on group posts: the commenter must be able to read the group. */
async function groupPostTarget(id: string, v: Awaited<ReturnType<typeof requireVerified>>) {
  const { getGroup, accessFor } = await import("@/lib/groups");
  const [p] = await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, id));
  if (!p || p.status !== "visible") fail("Post not found.");
  const g = await getGroup(p!.groupId);
  if (!g) fail("Group not found.");
  const a = await accessFor(v, g!);
  if (!a.canPost) fail("Join the group to comment.");
  return { unitId: g!.unitId };
}

export async function addCommentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireVerified();
    if (!(await rateLimit(`comment:${v.id}`, 10, 600))) fail("You're commenting very fast. Please wait a few minutes.");
    const targetType = str(fd, "targetType") as keyof typeof TARGETS;
    const targetId = str(fd, "targetId");
    const body = str(fd, "body").slice(0, 1500);
    if (!TARGETS[targetType] && (targetType as string) !== "group_post") fail("Unknown item.");
    if (body.length < 2) fail("Write a comment first.");
    let target: { unitId: string } | undefined;
    if ((targetType as string) === "group_post") target = await groupPostTarget(targetId, v);
    else {
      const table = TARGETS[targetType];
      [target] = await db.select({ unitId: table.unitId }).from(table).where(eq(table.id, targetId));
    }
    if (!target) fail("Item not found.");
    const r = await screen(body, v.user.birthYear);
    const [c] = await db.insert(schema.comments).values({ targetType, targetId, unitId: target!.unitId, authorId: v.id, body, status: r.status, flags: r.flags }).returning();
    if (r.status === "checking") await enqueue("moderate", { type: "comment", id: c.id });
    if (r.status === "held") await openCase({ targetType: "comment", targetId: c.id, reason: r.flags.includes("under-18") ? "minor" : "keyword", flags: r.flags });
    refresh();
    return { ok: true, message: r.status === "visible" ? "Posted." : "Thank you! Your comment will appear after a quick check." };
  });
}

export async function submitPrayerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireVerified();
    if (!(await rateLimit(`prayer:${v.id}`, 5, 3600))) fail("You've shared several requests this hour. Please try again later.");
    const body = str(fd, "body").slice(0, 1000);
    if (body.length < 5) fail("Write your prayer intention.");
    const unitId = str(fd, "unitId");
    const [m] = await db.select().from(schema.memberships).where(and(eq(schema.memberships.userId, v.id), eq(schema.memberships.unitId, unitId), eq(schema.memberships.status, "approved")));
    const unit = await getUnit(unitId);
    if (!unit || (!m && !canManageUnit(v, unit))) fail("Choose one of your parishes.");
    const visibility = ["unit", "diocese", "national"].includes(str(fd, "visibility")) ? str(fd, "visibility") : "unit";
    const chain = await getChain(unit!);
    const scope = visibility === "national" ? chain[0] : visibility === "diocese" ? (chain.find((u) => u.level === "diocese") ?? unit!) : unit!;
    const r = await screen(body, v.user.birthYear);
    const [p] = await db.insert(schema.prayerRequests).values({
      unitId: unit!.id, scopeUnitId: scope.id, authorId: v.id, body, visibility, anonymous: bool(fd, "anonymous"),
      status: r.status, flags: r.flags, wellbeingFlag: r.wellbeing, expiresAt: new Date(Date.now() + 30 * 86_400_000),
    }).returning();
    if (r.status === "checking") await enqueue("moderate", { type: "prayer", id: p.id });
    if (r.status === "held") await openCase({ targetType: "prayer", targetId: p.id, reason: r.flags.includes("under-18") ? "minor" : "keyword", flags: r.flags });
    refresh();
    return { ok: true, message: r.status === "visible" ? "Your request is shared. We are praying with you." : "Thank you. Your request will be shared after a quick check. We are praying with you." };
  });
}

export async function prayedAction(fd: FormData) {
  const v = await requireViewer();
  const id = str(fd, "id");
  const ins = await db.insert(schema.prayedMarks).values({ requestId: id, userId: v.id }).onConflictDoNothing().returning();
  if (ins.length) await db.update(schema.prayerRequests).set({ prayedCount: sql`${schema.prayerRequests.prayedCount} + 1` }).where(eq(schema.prayerRequests.id, id));
  refresh();
}

/** Members can report any content or profile. Three reports hide it until a moderator decides. */
export async function reportAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    if (!(await rateLimit(`report:${v.id}`, 20, 3600))) fail("You've sent a lot of reports. Please try again later.");
    const targetType = str(fd, "targetType") as TargetType;
    const targetId = str(fd, "targetId");
    if (!TARGET_TYPES.includes(targetType) || !/^[0-9a-f-]{36}$/i.test(targetId)) fail("Can't report this.");
    if (targetType === "profile" && targetId === v.id) fail("You can't report yourself.");
    const reason = str(fd, "reason").slice(0, 300) || null;
    const r = await fileReport(v.id, targetType, targetId, reason);
    if (r === "gone") fail("That item no longer exists.");
    refresh();
    return { ok: true, message: "Thanks for telling us. A moderator will look at it." };
  });
}

/** Approve / hide / remove / warn / suspend / dismiss a moderation case. */
export async function decideCaseAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const decision = str(fd, "decision") as Decision;
    if (decision === ("escalate" as Decision)) {
      const [c] = await db.select().from(schema.moderationCases).where(eq(schema.moderationCases.id, str(fd, "caseId")));
      if (!c || c.status !== "open") fail("Case not found.");
      if (!(await canDecide(v, c!))) fail("You can't move this case.");
      if (!(await escalate(c!, v.id))) fail("This case is already at the national level.");
      refresh();
      return { ok: true, message: "Escalated." };
    }
    if (!DECISIONS.includes(decision)) fail("Choose a decision.");
    const r = await decide(v, str(fd, "caseId"), decision, { reason: str(fd, "reason"), days: Number(str(fd, "days") || 7) });
    if (!r.ok) fail(r.error ?? "Couldn't do that.");
    refresh();
    return { ok: true, message: "Done." };
  });
}

/** Kept for old forms: approve or remove a comment / prayer request through its case. */
export async function moderateAction(fd: FormData) {
  const v = await requireViewer();
  const type = str(fd, "type") === "comment" ? "comment" : "prayer";
  const id = str(fd, "id");
  const c = await openCase({ targetType: type, targetId: id, reason: "held" });
  if (!c) return;
  await decide(v, c.id, str(fd, "decision") === "approve" ? "approve" : "remove");
  refresh();
}

export async function decideMembershipAction(fd: FormData) {
  const v = await requireViewer();
  const id = str(fd, "membershipId");
  const decision = str(fd, "decision");
  const [m] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, id));
  if (!m || m.status !== "pending") return;
  const unit = await getUnit(m.unitId);
  if (!unit || !canManageUnit(v, unit)) throw new Error("Not allowed");
  let unitId = m.unitId;
  const linkTo = str(fd, "linkUnitId");
  if (decision === "approve" && linkTo) {
    const target = await getUnit(linkTo);
    if (target && target.path.startsWith(unit.path) && (target.level === "parish" || target.level === "station")) unitId = target.id;
  }
  if (decision === "approve") {
    await db.update(schema.memberships).set({ status: "approved", unitId, approvedBy: v.id, decidedAt: new Date() }).where(eq(schema.memberships.id, id));
    await db.update(schema.users).set({ status: "verified" }).where(and(eq(schema.users.id, m.userId), eq(schema.users.status, "pending")));
    await notifyUsers([m.userId], { kind: "membership", title: "Welcome! Your membership is approved", body: "You can now comment, share prayer requests and suggest photos.", link: "/account" });
  } else {
    await db.update(schema.memberships).set({ status: "rejected", approvedBy: v.id, decidedAt: new Date() }).where(eq(schema.memberships.id, id));
    await notifyUsers([m.userId], { kind: "membership", title: "Your membership request was not approved", body: "Please speak to your parish admin or choose another parish.", link: "/account" });
  }
  await audit(v.id, `membership.${decision}`, { unitId: unit.id, targetType: "membership", targetId: id });
  refresh();
}
