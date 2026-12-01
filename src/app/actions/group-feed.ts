"use server";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { attempt, fail, requireVerified, requireViewer, str, type ActionState } from "@/lib/guard";
import { accessFor, getGroup, memberIds, groupName } from "@/lib/groups";
import { rateLimit } from "@/lib/ratelimit";
import { enqueue } from "@/lib/queue";
import { openCase } from "@/lib/modqueue";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";
import { screen } from "@/app/actions/community";

const refresh = (id: string) => revalidatePath(`/groups/${id}`);

/** Post to a group's feed. Under-18s and flagged posts wait for the group's moderators. */
export async function createGroupPostAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireVerified();
    const g = await getGroup(str(fd, "groupId"));
    if (!g) fail("Group not found.");
    const a = await accessFor(v, g!);
    if (!a.canPost) fail(a.canRead ? "Join the group to post." : "Group not found.");
    if (!(await rateLimit(`gpost:${v.id}`, 10, 600))) fail("You're posting very fast. Please wait a few minutes.");
    const body = str(fd, "body").slice(0, 3000);
    if (body.length < 2) fail("Write something first.");
    const r = await screen(body, v.user.birthYear);
    const status = r.status;
    const [p] = await db.insert(schema.groupPosts).values({ groupId: g!.id, authorId: v.id, body, status, flags: r.flags }).returning();
    if (status === "held") await openCase({ targetType: "group_post", targetId: p.id, reason: r.flags.includes("under-18") ? "minor" : "keyword", flags: r.flags });
    else if (status === "checking") await enqueue("moderate", { type: "group_post", id: p.id });
    refresh(g!.id);
    return { ok: true, message: status === "visible" ? "Posted." : "Thanks! Your post will appear after a group moderator has looked at it." };
  });
}

export async function deleteGroupPostAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const [p] = await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, str(fd, "postId")));
    if (!p) fail("Post not found.");
    const g = await getGroup(p!.groupId);
    const a = await accessFor(v, g!);
    if (p!.authorId !== v.id && !a.isModerator) fail("Only the author or a group moderator can remove this post.");
    await db.update(schema.groupPosts).set({ status: "removed" }).where(eq(schema.groupPosts.id, p!.id));
    if (p!.authorId !== v.id) await audit(v.id, "mod.remove", { unitId: g!.unitId, targetType: "group_post", targetId: p!.id, before: { status: p!.status } });
    refresh(p!.groupId);
    return { ok: true, message: "Post removed." };
  });
}

/** Group admins and moderators add events to the group's calendar. */
export async function createGroupEventAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireVerified();
    const g = await getGroup(str(fd, "groupId"));
    if (!g) fail("Group not found.");
    const a = await accessFor(v, g!);
    if (!a.isModerator) fail("Only the group's admins and moderators can add events.");
    const title = str(fd, "title").slice(0, 120);
    if (title.length < 3) fail("Give the event a title.");
    const when = new Date(str(fd, "startsAt"));
    if (Number.isNaN(when.getTime())) fail("Choose a date and time.");
    const [e] = await db.insert(schema.groupEvents).values({ groupId: g!.id, title, description: str(fd, "description").slice(0, 1000), venue: str(fd, "venue").slice(0, 160) || null, startsAt: when, createdBy: v.id }).returning();
    await notifyUsers((await memberIds(g!)).filter((id) => id !== v.id), { kind: "group", title: `New event in ${groupName(g!, g!.unit)}: ${title}`, link: `/groups/${g!.id}?tab=events` });
    await audit(v.id, "group.event.create", { unitId: g!.unitId, targetType: "group_event", targetId: e.id, after: { title } });
    refresh(g!.id);
    return { ok: true, message: "Event added." };
  });
}

export async function deleteGroupEventAction(_: ActionState, fd: FormData): Promise<ActionState> {
  return attempt(async () => {
    const v = await requireViewer();
    const [e] = await db.select().from(schema.groupEvents).where(eq(schema.groupEvents.id, str(fd, "eventId")));
    if (!e) fail("Event not found.");
    const g = await getGroup(e!.groupId);
    if (!(await accessFor(v, g!)).isModerator) fail("Only the group's admins and moderators can remove events.");
    await db.delete(schema.groupEvents).where(and(eq(schema.groupEvents.id, e!.id)));
    refresh(e!.groupId);
    return { ok: true, message: "Event removed." };
  });
}
