"use server";
import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { attempt, fail, requireVerified, requireViewer, str, type ActionState } from "@/lib/guard";
import { accessFor, getGroup, groupAdminIds, groupName, type GroupRow, joinGroup } from "@/lib/groups";
import { canManageUnit } from "@/lib/permissions";
import { getUnit } from "@/lib/units";
import { notifyUsers } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { deleteObject } from "@/lib/storage";
import { rateLimit } from "@/lib/ratelimit";
import type { Viewer } from "@/lib/auth";

const refresh = (id?: string) => { revalidatePath("/groups"); if (id) { revalidatePath(`/groups/${id}`); revalidatePath(`/groups/${id}/info`); } };

async function loadAdmin(v: Viewer, id: string): Promise<GroupRow> {
  const g = await getGroup(id);
  if (!g) fail("Group not found.");
  const a = await accessFor(v, g!);
  if (!a.isAdmin) fail("Only the group’s admins can do that.");
  return g!;
}
async function findUser(username: string) {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.username, username.toLowerCase().replace(/^@/, "").trim()));
  return u ?? null;
}
function cleanName(s: string) { return s.replace(/\s+/g, " ").trim().slice(0, 80); }

const GROUP_VISIBILITY = ["public", "private", "invite"] as const;
const GROUP_CATEGORY = ["interest", "choir", "committee", "ministry", "other"] as const;
const pick = <T extends readonly string[]>(list: T, v: string, d: T[number]): T[number] => ((list as readonly string[]).includes(v) ? v : d);

/** Any verified member can start a group in a unit they belong to; unit admins can also make it the unit's official group. */
export async function createGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireVerified();
    if (!(await rateLimit(`group-create:${v.id}`, 5, 86400))) fail("You've started several groups today. Please try again tomorrow.");
    const unit = await getUnit(str(fd, "unitId"));
    if (!unit) fail("Choose the unit this group belongs to.");
    const manager = canManageUnit(v, unit!);
    if (!manager) {
      const mine = await db.select({ path: schema.units.path }).from(schema.memberships).innerJoin(schema.units, eq(schema.units.id, schema.memberships.unitId))
        .where(and(eq(schema.memberships.userId, v.id), eq(schema.memberships.status, "approved")));
      if (!mine.some((m) => m.path.startsWith(unit!.path))) fail("Choose your parish or a unit above it.");
    }
    const name = cleanName(str(fd, "name"));
    if (name.length < 3) fail("Give the group a name (at least 3 letters).");
    const description = str(fd, "description").slice(0, 500);
    const { checkText } = await import("@/lib/moderation");
    const { getSettings } = await import("@/lib/settings");
    const s = await getSettings();
    const chk = checkText(`${name} ${description}`, s.blockedWords, s.wellbeingWords);
    if (chk.blocked.length) fail("Please choose a kinder name and description.");
    const [dup] = await db.select({ id: schema.groups.id }).from(schema.groups).where(and(eq(schema.groups.unitId, unit!.id), eq(schema.groups.name, name)));
    if (dup) fail(`${unit!.name} already has a group called “${name}”.`);
    const visibility = pick(GROUP_VISIBILITY, str(fd, "visibility"), "public");
    const category = pick(GROUP_CATEGORY, str(fd, "category"), "interest");
    const official = manager && (fd.get("official") === "on" || fd.get("official") === "1");
    const [g] = await db.insert(schema.groups).values({ unitId: unit!.id, kind: "custom", name, description, visibility, category, official, createdBy: v.id }).returning();
    await db.insert(schema.groupMembers).values({ groupId: g.id, userId: v.id, role: "admin", status: "active", decidedBy: v.id, decidedAt: new Date() });
    await audit(v.id, "group.create", { unitId: unit!.id, targetType: "group", targetId: g.id, after: { name, visibility, category, official } });
    refresh();
    return { ok: true, message: `${name} created.`, redirect: `/groups/${g.id}?created=1` };
  });
}

export async function updateGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await loadAdmin(v, str(fd, "groupId"));
    const description = str(fd, "description").slice(0, 500);
    const name = g.kind === "unit" ? g.name : cleanName(str(fd, "name"));
    if (name.length < 3) fail("Give the group a name (at least 3 letters).");
    const visibility = g.kind === "unit" ? g.visibility : pick(GROUP_VISIBILITY, str(fd, "visibility") || g.visibility, "public");
    const category = pick(GROUP_CATEGORY, str(fd, "category") || g.category, "interest");
    const official = g.kind === "custom" && canManageUnit(v, g.unit) ? fd.get("official") === "on" : g.official;
    await db.update(schema.groups).set({ name, description, visibility, category, official }).where(eq(schema.groups.id, g.id));
    refresh(g.id);
    return { ok: true, message: "Saved." };
  });
}

export async function archiveGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await loadAdmin(v, str(fd, "groupId"));
    if (g.kind === "unit") fail("A unit’s own group can’t be archived.");
    const archive = !g.archivedAt;
    await db.update(schema.groups).set({ archivedAt: archive ? new Date() : null }).where(eq(schema.groups.id, g.id));
    await audit(v.id, archive ? "group.archive" : "group.restore", { unitId: g.unitId, targetType: "group", targetId: g.id });
    refresh(g.id);
    return { ok: true, message: archive ? "Group archived. Members can still read it, but nobody can post." : "Group restored." };
  });
}

export async function deleteGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await getGroup(str(fd, "groupId"));
    if (!g) fail("Group not found.");
    if (g!.kind === "unit") fail("A unit’s own group can’t be deleted.");
    if (!canManageUnit(v, g!.unit)) fail("Only admins of the unit can delete its groups.");
    if (str(fd, "confirm").toLowerCase() !== g!.name.toLowerCase()) fail(`Type the group’s name (“${g!.name}”) to confirm.`);
    const files = await db.select().from(schema.groupAttachments).where(eq(schema.groupAttachments.groupId, g!.id));
    await db.delete(schema.groups).where(eq(schema.groups.id, g!.id));
    for (const f of files) { await deleteObject(f.key).catch(() => {}); if (f.thumbKey) await deleteObject(f.thumbKey).catch(() => {}); }
    await audit(v.id, "group.delete", { unitId: g!.unitId, targetType: "group", targetId: g!.id, before: { name: g!.name } });
    refresh();
    return { ok: true, message: "Group deleted.", redirect: "/groups" };
  });
}

export async function requestJoinAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireVerified();
    const g = await getGroup(str(fd, "groupId"));
    if (!g || g.archivedAt) fail("Group not found.");
    if (g!.kind === "unit") fail(`Everyone in ${g!.unit.name} is in this group automatically. Join the unit to take part.`);
    const note = str(fd, "note").slice(0, 300) || null;
    const r = await joinGroup(v, g!, note);
    if (r === "member") return { ok: true, message: "You’re already in this group." };
    if (r === "pending") return { ok: true, message: "Your request is waiting for a group admin." };
    if (r === "joined") { refresh(g!.id); return { ok: true, message: `Welcome to ${groupName(g!, g!.unit)}!` }; }
    if (r === "invite-only") fail("This group is invite-only. Ask one of its admins for an invitation.");
    const name = groupName(g!, g!.unit);
    await notifyUsers(await groupAdminIds(g!), { kind: "group", title: `Someone asked to join ${name}`, body: note ?? undefined, link: `/groups/${g!.id}/info#requests` });
    refresh(g!.id);
    return { ok: true, message: "Request sent. You’ll get a notification when an admin decides." };
  });
}

export async function cancelRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const id = str(fd, "groupId");
    await db.delete(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, id), eq(schema.groupMembers.userId, v.id), eq(schema.groupMembers.status, "pending")));
    refresh(id);
    return { ok: true, message: "Request withdrawn." };
  });
}

export async function decideRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await loadAdmin(v, str(fd, "groupId"));
    const userId = str(fd, "userId");
    const approve = str(fd, "decision") === "approve";
    const [m] = await db.select().from(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.userId, userId)));
    if (!m || m.status !== "pending") fail("That request has already been handled.");
    await db.update(schema.groupMembers).set({ status: approve ? "active" : "declined", decidedBy: v.id, decidedAt: new Date() }).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.userId, userId)));
    const name = groupName(g, g.unit);
    await notifyUsers([userId], approve
      ? { kind: "group", title: `Welcome to ${name}!`, body: "Your request to join was approved.", link: `/groups/${g.id}` }
      : { kind: "group", title: `Your request to join ${name} was declined`, body: "You can ask the group’s admins if you think this was a mistake.", link: `/groups?tab=discover` });
    refresh(g.id);
    return { ok: true, message: approve ? "Request approved." : "Request declined." };
  });
}

export async function addMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await loadAdmin(v, str(fd, "groupId"));
    if (g.kind === "unit") fail("Unit group members follow the unit’s membership automatically.");
    const u = await findUser(str(fd, "username"));
    if (!u) fail(`No account called “${str(fd, "username")}”.`);
    if (u!.status !== "verified") fail("That person isn’t a verified member yet.");
    const role = str(fd, "role") === "admin" ? "admin" : str(fd, "role") === "moderator" ? "moderator" : "member";
    const [cur] = await db.select().from(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.userId, u!.id)));
    if (cur?.status === "active") return { ok: true, message: "Already a member." };
    // People are invited and accept themselves (nobody is put in a group without saying yes).
    await db.insert(schema.groupMembers).values({ groupId: g.id, userId: u!.id, role, status: "invited", decidedBy: v.id, decidedAt: new Date() })
      .onConflictDoUpdate({ target: [schema.groupMembers.groupId, schema.groupMembers.userId], set: { status: "invited", role, decidedBy: v.id, decidedAt: new Date() } });
    await notifyUsers([u!.id], { kind: "group", title: `You're invited to join ${g.name}`, link: `/groups/${g.id}` });
    await audit(v.id, "group.invite", { unitId: g.unitId, targetType: "group", targetId: g.id, after: { userId: u!.id, role } });
    refresh(g.id);
    return { ok: true, message: "Invitation sent." };
  });
}

export async function setMemberRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await loadAdmin(v, str(fd, "groupId"));
    if (g.kind === "unit") fail("Unit group admins are the unit’s admins.");
    const userId = str(fd, "userId");
    const role = str(fd, "role") === "admin" ? "admin" : str(fd, "role") === "moderator" ? "moderator" : "member";
    await db.update(schema.groupMembers).set({ role }).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.userId, userId), eq(schema.groupMembers.status, "active")));
    refresh(g.id);
    await audit(v.id, "group.role", { unitId: g.unitId, targetType: "group", targetId: g.id, after: { userId, role } });
    return { ok: true, message: role === "admin" ? "Now a group admin." : role === "moderator" ? "Now a group moderator." : "Now a regular member." };
  });
}

export async function removeMemberAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await loadAdmin(v, str(fd, "groupId"));
    const userId = str(fd, "userId");
    if (g.kind === "unit") fail("Unit group members follow the unit’s membership automatically.");
    await db.delete(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.userId, userId)));
    refresh(g.id);
    return { ok: true, message: "Removed from the group." };
  });
}

export async function leaveGroupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const g = await getGroup(str(fd, "groupId"));
    if (!g) fail("Group not found.");
    if (g!.kind === "unit") fail("You leave a unit’s group by leaving the unit.");
    await db.delete(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g!.id), eq(schema.groupMembers.userId, v.id)));
    refresh(g!.id);
    return { ok: true, message: `You left ${g!.name}.`, redirect: "/groups" };
  });
}
