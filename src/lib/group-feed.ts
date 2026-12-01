/** Group feed (posts + comments), events and the member list, with the profile-visibility rule applied. */
import { db, schema } from "@/db";
import { and, asc, desc, eq, gte, inArray, ne, or, sql } from "drizzle-orm";
import type { GroupRow } from "@/lib/groups";
import { subtreePeople } from "@/lib/groups";
import { getSettings } from "@/lib/settings";
import { canSeeProfile, NEUTRAL_LABEL, type PublicPerson } from "@/lib/profile-visibility";
import { peopleFor } from "@/lib/people";

export type FeedComment = { id: string; body: string; status: string; createdAt: Date; authorId: string; author: PublicPerson };
export type FeedPost = { id: string; body: string; status: string; createdAt: Date; authorId: string | null; author: PublicPerson; comments: FeedComment[]; reportCount: number };

/** Visible posts (plus the viewer's own posts still waiting for review), newest first. */
export async function feedFor(groupId: string, viewerId: string, limit = 30): Promise<FeedPost[]> {
  const posts = await db.select().from(schema.groupPosts)
    .where(and(eq(schema.groupPosts.groupId, groupId), or(eq(schema.groupPosts.status, "visible"), and(eq(schema.groupPosts.authorId, viewerId), ne(schema.groupPosts.status, "removed")))))
    .orderBy(desc(schema.groupPosts.createdAt)).limit(limit);
  const ids = posts.map((p) => p.id);
  const comments = ids.length ? await db.select().from(schema.comments)
    .where(and(eq(schema.comments.targetType, "group_post"), inArray(schema.comments.targetId, ids), or(eq(schema.comments.status, "visible"), and(eq(schema.comments.authorId, viewerId), ne(schema.comments.status, "removed")))))
    .orderBy(asc(schema.comments.createdAt)) : [];
  const people = await peopleFor([...posts.map((p) => p.authorId), ...comments.map((c) => c.authorId)], { id: viewerId });
  const anon: PublicPerson = { id: null, username: null, displayName: "Former member", avatarImage: null, hidden: true };
  return posts.map((p) => ({
    id: p.id, body: p.body, status: p.status, createdAt: p.createdAt, authorId: p.authorId, reportCount: p.reportCount,
    author: (p.authorId && people.get(p.authorId)) || anon,
    comments: comments.filter((c) => c.targetId === p.id).map((c) => ({ id: c.id, body: c.body, status: c.status, createdAt: c.createdAt, authorId: c.authorId, author: people.get(c.authorId) ?? anon })),
  }));
}

export async function upcomingGroupEvents(groupId: string, limit = 20) {
  return db.select().from(schema.groupEvents).where(and(eq(schema.groupEvents.groupId, groupId), gte(schema.groupEvents.startsAt, new Date(Date.now() - 86_400_000))))
    .orderBy(asc(schema.groupEvents.startsAt)).limit(limit);
}

export type ListedMember = { id: string; name: string; username: string | null; avatar: string | null; role: string; unitName?: string; hidden: boolean };

/**
 * Members a viewer may see. Members below the minimum profile age (or hidden by a moderator) never
 * appear by name: they are counted as "CYON member" entries without a name, picture or link.
 */
export async function groupMemberList(g: GroupRow, viewerId: string): Promise<{ shown: ListedMember[]; hiddenCount: number; hiddenIds: string[] }> {
  const minAge = (await getSettings()).profileMinAge;
  let rows: { id: string; name: string; username: string; avatar: string | null; role: string; unitName?: string; birthYear: number | null; profileHidden: boolean }[] = [];
  if (g.kind === "custom") {
    rows = await db.select({ id: schema.users.id, name: schema.users.displayName, username: schema.users.username, avatar: schema.users.avatarImage, role: schema.groupMembers.role, birthYear: schema.users.birthYear, profileHidden: schema.users.profileHidden })
      .from(schema.groupMembers).innerJoin(schema.users, eq(schema.users.id, schema.groupMembers.userId))
      .where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.status, "active"))).orderBy(asc(schema.users.displayName));
  } else {
    const r = await db.execute(sql`select distinct on (u.id) u.id, u.display_name as name, u.username, u.avatar_image as avatar, u.birth_year, u.profile_hidden, p.unit_name
      from ${subtreePeople(g.unit.path)} p join ${schema.users} u on u.id = p.user_id order by u.id, p.pri limit 500`);
    rows = (r as unknown as { id: string; name: string; username: string; avatar: string | null; birth_year: number | null; profile_hidden: boolean; unit_name: string }[])
      .map((x) => ({ id: x.id, name: x.name, username: x.username, avatar: x.avatar, role: "member", unitName: x.unit_name, birthYear: x.birth_year, profileHidden: x.profile_hidden }));
  }
  const shown: ListedMember[] = []; const hiddenIds: string[] = [];
  for (const r of rows) {
    if (canSeeProfile({ id: r.id, birthYear: r.birthYear, profileHidden: r.profileHidden }, { id: viewerId }, minAge)) shown.push({ id: r.id, name: r.name, username: r.username, avatar: r.avatar, role: r.role, unitName: r.unitName, hidden: false });
    else hiddenIds.push(r.id);
  }
  shown.sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "admin" ? -1 : b.role === "admin" ? 1 : a.role === "moderator" ? -1 : 1));
  return { shown, hiddenCount: hiddenIds.length, hiddenIds };
}

export { NEUTRAL_LABEL };
