/**
 * Groups: one automatic group per unit (members = approved members of the unit or any unit below it,
 * computed live) plus custom groups scoped to a unit with their own member list.
 * Access rules live here so pages, API routes and the media route all agree.
 */
import { db, schema } from "@/db";
import { and, desc, eq, inArray, isNull, or, sql, count } from "drizzle-orm";
import type { Group, Unit } from "@/db/schema";
import type { Viewer } from "@/lib/auth";
import { canManageUnit } from "@/lib/permissions";
import { pathIds } from "@/lib/units";
import { getSettings } from "@/lib/settings";
import { NEUTRAL_LABEL, visibleProfileSql } from "@/lib/profile-visibility";

export type GroupRow = Group & { unit: Unit };
export type Access = {
  canRead: boolean; canPost: boolean; isAdmin: boolean;
  /** Group admins and moderators (and unit admins above) decide on reported/held group content. */
  isModerator?: boolean;
  /** member = in the group; pending = asked to join; invited = invited, not yet accepted; none = not in it. */
  status: "member" | "pending" | "invited" | "declined" | "none";
  viaUnit: boolean;
};

export const groupName = (g: Pick<Group, "kind" | "name">, unit: Pick<Unit, "name">) => (g.kind === "unit" ? unit.name : g.name);

/** Create unit groups for any units that don't have one yet (new units, units added by older code paths). */
export async function ensureUnitGroups() {
  await db.execute(sql`insert into ${schema.groups} (unit_id, kind, name, description)
    select u.id, 'unit', u.name, 'Everyone in ' || u.name || ' and the units below it.' from ${schema.units} u
    where not exists (select 1 from ${schema.groups} g where g.unit_id = u.id and g.kind = 'unit')
    on conflict do nothing`);
}

export async function getGroup(id: string): Promise<GroupRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await db.select({ g: schema.groups, u: schema.units }).from(schema.groups).innerJoin(schema.units, eq(schema.units.id, schema.groups.unitId)).where(eq(schema.groups.id, id));
  return r ? { ...r.g, unit: r.u } : null;
}
export async function unitGroupFor(unitId: string) {
  await ensureUnitGroups();
  const [g] = await db.select().from(schema.groups).where(and(eq(schema.groups.unitId, unitId), eq(schema.groups.kind, "unit")));
  return g ?? null;
}

/**
 * People in a unit's subtree: approved members of the unit or any unit below it, plus the admins of
 * those units (an Owerri admin belongs to the national group too). Returns rows of (user_id, unit_name).
 */
export const subtreePeople = (unitPath: string) => sql`(
  select m.user_id, mu.name as unit_name, 0 as pri from ${schema.memberships} m join ${schema.units} mu on mu.id = m.unit_id
    where m.status = 'approved' and mu.path like ${unitPath + "%"}
  union all
  select a.user_id, au.name as unit_name, 1 as pri from ${schema.unitAdmins} a join ${schema.units} au on au.id = a.unit_id
    where au.path like ${unitPath + "%"}
)`;

/** Is the user in this unit's subtree (member or admin of it or of a unit below)? */
export async function isUnitMember(userId: string, unitPath: string) {
  const rows = await db.execute(sql`select 1 from ${subtreePeople(unitPath)} p where p.user_id = ${userId} limit 1`);
  return (rows as unknown as unknown[]).length > 0;
}

export async function accessFor(v: Viewer | null, g: GroupRow): Promise<Access> {
  const none: Access = { canRead: false, canPost: false, isAdmin: false, status: "none", viaUnit: false };
  if (!v || v.status === "suspended") return none;
  const manager = canManageUnit(v, g.unit);
  if (g.kind === "unit") {
    const member = await isUnitMember(v.id, g.unit.path);
    const ok = member || manager;
    return { canRead: ok, canPost: ok && !g.archivedAt, isAdmin: manager, isModerator: manager, status: member || manager ? "member" : "none", viaUnit: member };
  }
  const [m] = await db.select().from(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.userId, v.id)));
  const active = m?.status === "active";
  const isAdmin = manager || (active && m.role === "admin");
  const isModerator = isAdmin || (active && m.role === "moderator");
  const ok = active || manager;
  // Public groups can be read by any signed-in member; private and invite-only ones only by their members.
  const canRead = ok || g.visibility === "public";
  return { canRead, canPost: ok && !g.archivedAt, isAdmin, isModerator, status: active || manager ? "member" : ((m?.status as Access["status"]) ?? "none"), viaUnit: false };
}

/** What happens when a member asks to join a custom group. */
export type JoinResult = "member" | "pending" | "joined" | "requested" | "invite-only";
/**
 * Join rules: public groups join at once; anyone invited accepts their invitation; private groups
 * create a pending request for the group admins; invite-only groups refuse without an invitation.
 */
export async function joinGroup(v: Viewer, g: GroupRow, note: string | null = null): Promise<JoinResult> {
  const a = await accessFor(v, g);
  if (a.status === "member") return "member";
  if (a.status === "pending") return "pending";
  if (g.visibility === "public" || a.status === "invited") {
    await db.insert(schema.groupMembers).values({ groupId: g.id, userId: v.id, role: "member", status: "active", decidedAt: new Date() })
      .onConflictDoUpdate({ target: [schema.groupMembers.groupId, schema.groupMembers.userId], set: { status: "active", decidedAt: new Date() } });
    return "joined";
  }
  if (g.visibility === "invite") return "invite-only";
  await db.insert(schema.groupMembers).values({ groupId: g.id, userId: v.id, role: "member", status: "pending", note })
    .onConflictDoUpdate({ target: [schema.groupMembers.groupId, schema.groupMembers.userId], set: { status: "pending", note, decidedAt: null, decidedBy: null, createdAt: new Date() } });
  return "requested";
}

/** User ids in the group (for announcements and notifications). */
export async function memberIds(g: GroupRow): Promise<string[]> {
  if (g.kind === "unit") {
    const rows = await db.execute(sql`select distinct p.user_id from ${subtreePeople(g.unit.path)} p join ${schema.users} u on u.id = p.user_id where u.status <> 'suspended'`);
    return (rows as unknown as { user_id: string }[]).map((r) => r.user_id);
  }
  const rows = await db.select({ id: schema.groupMembers.userId }).from(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.status, "active")));
  return rows.map((r) => r.id);
}

export async function memberCounts(gs: GroupRow[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const custom = gs.filter((g) => g.kind === "custom").map((g) => g.id);
  if (custom.length) {
    const rows = await db.select({ g: schema.groupMembers.groupId, n: count() }).from(schema.groupMembers)
      .where(and(inArray(schema.groupMembers.groupId, custom), eq(schema.groupMembers.status, "active"))).groupBy(schema.groupMembers.groupId);
    for (const r of rows) out[r.g] = Number(r.n);
  }
  for (const g of gs.filter((x) => x.kind === "unit")) {
    const rows = await db.execute(sql`select count(distinct p.user_id)::int n from ${subtreePeople(g.unit.path)} p`);
    out[g.id] = (rows as unknown as { n: number }[])[0]?.n ?? 0;
  }
  for (const g of gs) out[g.id] ??= 0;
  return out;
}

/** Groups the viewer belongs to: unit groups up their membership chains, units they run, and custom groups they are in. */
export async function myGroups(v: Viewer): Promise<GroupRow[]> {
  await ensureUnitGroups();
  const ms = await db.select({ path: schema.units.path }).from(schema.memberships).innerJoin(schema.units, eq(schema.units.id, schema.memberships.unitId))
    .where(and(eq(schema.memberships.userId, v.id), eq(schema.memberships.status, "approved")));
  const unitIds = new Set<string>();
  for (const p of [...ms.map((m) => m.path), ...v.adminPaths]) for (const id of pathIds(p)) unitIds.add(id);
  const customIds = (await db.select({ id: schema.groupMembers.groupId }).from(schema.groupMembers)
    .where(and(eq(schema.groupMembers.userId, v.id), eq(schema.groupMembers.status, "active")))).map((r) => r.id);
  const conds = [];
  if (unitIds.size) conds.push(and(eq(schema.groups.kind, "unit"), inArray(schema.groups.unitId, [...unitIds])));
  if (customIds.length) conds.push(inArray(schema.groups.id, customIds));
  if (!conds.length) return [];
  const rows = await db.select({ g: schema.groups, u: schema.units }).from(schema.groups).innerJoin(schema.units, eq(schema.units.id, schema.groups.unitId))
    .where(and(or(...conds), isNull(schema.groups.archivedAt))).orderBy(desc(sql`coalesce(${schema.groups.lastMessageAt}, ${schema.groups.createdAt})`));
  return rows.map((r) => ({ ...r.g, unit: r.u }));
}

/** Browse / search every group (names and descriptions are visible to verified members). */
export async function searchGroups(q: string, opts: { unitId?: string; limit?: number; viewerId?: string } = {}): Promise<GroupRow[]> {
  await ensureUnitGroups();
  const term = q.trim().slice(0, 80);
  const conds = [isNull(schema.groups.archivedAt)];
  // Invite-only groups are not listed to people outside them.
  conds.push(opts.viewerId
    ? sql`(${schema.groups.visibility} <> 'invite' or exists (select 1 from ${schema.groupMembers} gm where gm.group_id = ${schema.groups.id} and gm.user_id = ${opts.viewerId} and gm.status in ('active','invited')))`
    : sql`${schema.groups.visibility} <> 'invite'`);
  if (term) {
    const like = `%${term.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    conds.push(or(sql`${schema.groups.name} ilike ${like}`, sql`${schema.units.name} ilike ${like}`, sql`${schema.groups.description} ilike ${like}`, sql`similarity(${schema.groups.name}, ${term}) > 0.3`, sql`similarity(${schema.units.name}, ${term}) > 0.3`)!);
  }
  if (opts.unitId) {
    const [u] = await db.select({ path: schema.units.path }).from(schema.units).where(eq(schema.units.id, opts.unitId));
    if (u) conds.push(sql`${schema.units.path} like ${u.path + "%"}`);
  }
  const rows = await db.select({ g: schema.groups, u: schema.units }).from(schema.groups).innerJoin(schema.units, eq(schema.units.id, schema.groups.unitId))
    .where(and(...conds))
    .orderBy(term ? desc(sql`greatest(similarity(${schema.groups.name}, ${term}), similarity(${schema.units.name}, ${term}))`) : sql`${schema.units.depth}`, desc(sql`coalesce(${schema.groups.lastMessageAt}, ${schema.groups.createdAt})`))
    .limit(opts.limit ?? 60);
  return rows.map((r) => ({ ...r.g, unit: r.u }));
}

/** Unread messages per group (others' messages after their last read; capped at 99). */
export async function unreadCounts(userId: string, groupIds: string[]): Promise<Record<string, number>> {
  if (!groupIds.length) return {};
  const rows = await db.execute(sql`
    select m.group_id, least(count(*), 99)::int n from ${schema.groupMessages} m
    left join ${schema.groupReads} r on r.group_id = m.group_id and r.user_id = ${userId}
    where m.group_id in ${sql.raw(`(${groupIds.map((id) => `'${id.replace(/[^0-9a-f-]/gi, "")}'`).join(",")})`)}
      and m.deleted_at is null and (m.author_id is null or m.author_id <> ${userId})
      and m.created_at > coalesce(r.last_read_at, now() - interval '14 days')
    group by m.group_id`);
  return Object.fromEntries((rows as unknown as { group_id: string; n: number }[]).map((r) => [r.group_id, r.n]));
}
export async function markRead(userId: string, groupId: string) {
  await db.insert(schema.groupReads).values({ groupId, userId, lastReadAt: new Date() }).onConflictDoUpdate({ target: [schema.groupReads.groupId, schema.groupReads.userId], set: { lastReadAt: new Date() } });
}

export async function lastMessages(groupIds: string[]) {
  if (!groupIds.length) return {} as Record<string, { body: string; authorName: string | null; createdAt: Date; kind: string; files: number }>;
  const rows = await db.execute(sql`
    select distinct on (m.group_id) m.group_id, m.body, m.kind, m.created_at,
      case when u.id is null then null when not ${visibleProfileSql(sql.raw("u.birth_year"), sql.raw("u.profile_hidden"), (await getSettings()).profileMinAge)} then ${NEUTRAL_LABEL} else u.display_name end as display_name,
      (select count(*)::int from ${schema.groupAttachments} a where a.message_id = m.id) files
    from ${schema.groupMessages} m left join ${schema.users} u on u.id = m.author_id
    where m.group_id in ${sql.raw(`(${groupIds.map((id) => `'${id.replace(/[^0-9a-f-]/gi, "")}'`).join(",")})`)} and m.deleted_at is null
    order by m.group_id, m.created_at desc`);
  return Object.fromEntries((rows as unknown as { group_id: string; body: string; kind: string; created_at: string; display_name: string | null; files: number }[])
    .map((r) => [r.group_id, { body: r.body, kind: r.kind, createdAt: new Date(r.created_at), authorName: r.display_name, files: r.files }]));
}

/** Group admins to notify about join requests (custom: its admins, else the unit's admins up the chain). */
export async function groupAdminIds(g: GroupRow): Promise<string[]> {
  const ids = new Set<string>();
  if (g.kind === "custom") {
    for (const r of await db.select({ id: schema.groupMembers.userId }).from(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.id), eq(schema.groupMembers.role, "admin"), eq(schema.groupMembers.status, "active")))) ids.add(r.id);
  }
  if (!ids.size) {
    for (const uid of pathIds(g.unit.path).reverse()) {
      const rows = await db.select({ id: schema.unitAdmins.userId }).from(schema.unitAdmins).where(eq(schema.unitAdmins.unitId, uid));
      if (rows.length) { rows.forEach((r) => ids.add(r.id)); break; }
    }
  }
  return [...ids];
}

