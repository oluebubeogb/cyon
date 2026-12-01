/** Server helpers that apply the profile-visibility rule with the live setting. */
import { db, schema } from "@/db";
import { and, asc, ilike, inArray, or, sql } from "drizzle-orm";
import { getSettings } from "@/lib/settings";
import { publicPerson, canSeeProfile, visibleProfileSql, type PublicPerson, type ViewerLike } from "@/lib/profile-visibility";

export async function profileMinAge(): Promise<number> {
  return (await getSettings()).profileMinAge;
}

/** Map user ids to what the viewer may see (neutral label for hidden members). */
export async function peopleFor(ids: (string | null | undefined)[], viewer: ViewerLike): Promise<Map<string, PublicPerson>> {
  const uniq = [...new Set(ids.filter((x): x is string => !!x))];
  const out = new Map<string, PublicPerson>();
  if (!uniq.length) return out;
  const minAge = await profileMinAge();
  const rows = await db.select({ id: schema.users.id, username: schema.users.username, displayName: schema.users.displayName, avatarImage: schema.users.avatarImage, birthYear: schema.users.birthYear, profileHidden: schema.users.profileHidden })
    .from(schema.users).where(inArray(schema.users.id, uniq));
  for (const r of rows) out.set(r.id, publicPerson(r, viewer, minAge));
  return out;
}

export async function personFor(id: string | null | undefined, viewer: ViewerLike): Promise<PublicPerson> {
  const m = await peopleFor([id], viewer);
  return (id && m.get(id)) || { id: null, username: null, displayName: "Former member", avatarImage: null, hidden: true };
}

export { canSeeProfile };

/**
 * The member directory: people who joined (or run) a unit, never suspended, and only those at or
 * above the minimum profile age (rule 6), filtered in SQL so hidden members never leave the database.
 */
export async function memberDirectory(q: string, minAge?: number, limit = 120) {
  const age = minAge ?? (await profileMinAge());
  const like = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  return db.select({
    id: schema.users.id, username: schema.users.username, displayName: schema.users.displayName, avatarImage: schema.users.avatarImage, bio: schema.users.bio,
    unit: sql<string | null>`(select u.name from ${schema.memberships} m join ${schema.units} u on u.id = m.unit_id where m.user_id = "users"."id" and m.status = 'approved' order by m.is_primary desc limit 1)`,
  }).from(schema.users)
    .where(and(
      sql`${schema.users.status} <> 'suspended'`,
      visibleProfileSql(schema.users.birthYear, schema.users.profileHidden, age),
      q ? or(ilike(schema.users.displayName, like), ilike(schema.users.username, like)) : undefined,
      sql`(exists (select 1 from ${schema.memberships} m where m.user_id = ${schema.users.id} and m.status = 'approved') or exists (select 1 from ${schema.unitAdmins} a where a.user_id = ${schema.users.id}))`,
    )).orderBy(asc(schema.users.displayName)).limit(limit);
}
