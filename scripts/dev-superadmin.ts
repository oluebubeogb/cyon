/** Local only: create (or reset) the env super-admin account for screenshots and testing.
 *  Usage: npx tsx --env-file=.env scripts/dev-superadmin.ts [username] [password] */
import { eq } from "drizzle-orm";
import { db, schema, sql } from "@/db";
import { hashPassword } from "@/lib/auth";

const username = process.argv[2] ?? process.env.SUPER_ADMIN_USERNAME?.split(",")[0]?.trim() ?? "oluebube";
const password = process.argv[3] ?? "cyon-admin-2026";
const passwordHash = await hashPassword(password);
const [have] = await db.select().from(schema.users).where(eq(schema.users.username, username));
if (have) await db.update(schema.users).set({ passwordHash, isSuperAdmin: true, status: "verified" }).where(eq(schema.users.id, have.id));
else await db.insert(schema.users).values({ username, displayName: "Oluebube Ogbonnaya", birthYear: 1995, passwordHash, isSuperAdmin: true, status: "verified", gender: "female" });
const [root] = await db.select().from(schema.units).where(eq(schema.units.level, "national"));
const [u] = await db.select().from(schema.users).where(eq(schema.users.username, username));
if (root) await db.insert(schema.unitAdmins).values({ unitId: root.id, userId: u.id }).onConflictDoNothing();
console.log(`[superadmin] ${username} ready (password: ${password})`);
await sql.end();
