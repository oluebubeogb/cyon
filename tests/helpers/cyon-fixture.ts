/** Temporary units, people and groups for the CYON database tests (all removed afterwards). */
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

export type UnitRow = typeof schema.units.$inferSelect;
export type UserRow = typeof schema.users.$inferSelect;

export function fixture(tag: string) {
  const stamp = `${tag}${Date.now().toString(36)}`;
  const made = { units: [] as string[], users: [] as string[], groups: [] as string[] };
  const year = new Date().getFullYear();
  return {
    stamp, made, year,
    async root(): Promise<UnitRow> { return (await db.select().from(schema.units).where(eq(schema.units.level, "national")))[0]; },
    async unit(parent: UnitRow, level: "province" | "diocese" | "parish", name: string): Promise<UnitRow> {
      const id = crypto.randomUUID();
      const [x] = await db.insert(schema.units).values({ id, level, name: `${name} ${stamp}`, slug: `${stamp}-${name.toLowerCase().replace(/\W+/g, "-")}`, parentId: parent.id, path: `${parent.path}${id}/`, depth: parent.depth + 1 }).returning();
      made.units.unshift(x.id); return x;
    },
    async user(name: string, birthYear: number | null, unit?: UnitRow, extra: Partial<typeof schema.users.$inferInsert> = {}): Promise<UserRow> {
      const [x] = await db.insert(schema.users).values({ username: `${stamp}${name}`.toLowerCase().slice(0, 30), displayName: `${name} ${stamp}`, birthYear, status: "verified", passwordHash: "x", ...extra }).returning();
      made.users.push(x.id);
      if (unit) await db.insert(schema.memberships).values({ userId: x.id, unitId: unit.id, status: "approved", isPrimary: true });
      return x;
    },
    async group(unit: UnitRow, name: string, visibility: "public" | "private" | "invite", createdBy: string) {
      const [g] = await db.insert(schema.groups).values({ unitId: unit.id, kind: "custom", name: `${name} ${stamp}`, visibility, createdBy }).returning();
      made.groups.push(g.id); return g;
    },
    async member(groupId: string, userId: string, role: "member" | "moderator" | "admin" = "member", status: "active" | "pending" | "invited" = "active") {
      await db.insert(schema.groupMembers).values({ groupId, userId, role, status });
    },
    async cleanup() {
      if (made.groups.length) await db.delete(schema.groups).where(inArray(schema.groups.id, made.groups));
      if (made.users.length) {
        await db.delete(schema.moderationCases).where(inArray(schema.moderationCases.subjectUserId, made.users));
        await db.delete(schema.unitAdmins).where(inArray(schema.unitAdmins.userId, made.users));
        await db.delete(schema.memberships).where(inArray(schema.memberships.userId, made.users));
        await db.delete(schema.users).where(inArray(schema.users.id, made.users));
      }
      for (const id of made.units) { await db.delete(schema.moderationCases).where(eq(schema.moderationCases.unitId, id)); await db.delete(schema.units).where(eq(schema.units.id, id)); }
    },
  };
}
