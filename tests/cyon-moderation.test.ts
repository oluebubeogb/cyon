import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { checkText, initialStatus } from "@/lib/moderation";
import { fixture, type UnitRow, type UserRow } from "./helpers/cyon-fixture";

describe("stricter defaults for minors", () => {
  it("posts by under-18s are always reviewed first", () => {
    expect(initialStatus({ isMinor: true, check: checkText("Training at 4?"), aiAvailable: false, strict: false })).toBe("held");
    expect(initialStatus({ isMinor: false, check: checkText("Training at 4?"), aiAvailable: false, strict: false })).toBe("visible");
  });
});

describe.skipIf(!process.env.DATABASE_URL)("moderation queue: routing, decisions, escalation, reports, audit (database)", () => {
  const fx = fixture("tm");
  let mq: typeof import("@/lib/modqueue"); let auth: typeof import("@/lib/auth");
  let province: UnitRow, diocese: UnitRow, parish: UnitRow;
  const u = {} as Record<"provAdmin" | "dioAdmin" | "parishAdmin" | "groupMod" | "author" | "minor" | "outsider" | "r1" | "r2" | "r3", UserRow>;
  let groupId = "";
  const actor = async (x: UserRow) => auth.buildActor((await db.select().from(schema.users).where(eq(schema.users.id, x.id)))[0]);
  const post = async (authorId: string, body: string, status: "visible" | "held" = "visible") =>
    (await db.insert(schema.groupPosts).values({ groupId, authorId, body, status }).returning())[0];
  const caseOf = async (targetId: string) => (await db.select().from(schema.moderationCases).where(eq(schema.moderationCases.targetId, targetId)))[0];
  const auditFor = async (targetId: string) => (await db.select().from(schema.auditLog).where(eq(schema.auditLog.targetId, targetId))).map((a) => a.action);

  beforeAll(async () => {
    mq = await import("@/lib/modqueue"); auth = await import("@/lib/auth");
    province = await fx.unit(await fx.root(), "province", "Mod Province");
    diocese = await fx.unit(province, "diocese", "Mod Diocese");
    parish = await fx.unit(diocese, "parish", "Mod Parish");
    for (const k of ["provAdmin", "dioAdmin", "parishAdmin", "groupMod", "author", "outsider", "r1", "r2", "r3"] as const) u[k] = await fx.user(k, fx.year - 25, parish);
    u.minor = await fx.user("minor", fx.year - 12, parish);
    await db.insert(schema.unitAdmins).values([{ unitId: province.id, userId: u.provAdmin.id }, { unitId: diocese.id, userId: u.dioAdmin.id }, { unitId: parish.id, userId: u.parishAdmin.id }]);
    const g = await fx.group(parish, "Mod Group", "public", u.groupMod.id);
    groupId = g.id;
    await fx.member(g.id, u.groupMod.id, "moderator");
    for (const k of ["author", "minor", "r1", "r2", "r3"] as const) await fx.member(g.id, u[k].id);
  });
  afterAll(async () => {
    await db.delete(schema.memberSanctions).where(inArray(schema.memberSanctions.userId, fx.made.users));
    await db.delete(schema.reports).where(inArray(schema.reports.reporterId, fx.made.users));
    await fx.cleanup();
  });

  it("routes group content to the group's moderators first, and nobody else outside the unit chain", async () => {
    const p = await post(u.minor.id, "Can under-13s play in the cup?", "held");
    const c = (await mq.openCase({ targetType: "group_post", targetId: p.id, reason: "minor", flags: ["under-18"] }))!;
    expect(c).toMatchObject({ level: "group", groupId, routeUnitId: parish.id, subjectUserId: u.minor.id, status: "open" });
    expect(await mq.canDecide(await actor(u.groupMod), c)).toBe(true);
    expect(await mq.canDecide(await actor(u.parishAdmin), c)).toBe(true);
    expect(await mq.canDecide(await actor(u.provAdmin), c)).toBe(true);
    expect(await mq.canDecide(await actor(u.outsider), c)).toBe(false);
    expect(await mq.canDecide(await actor(u.minor), c)).toBe(false);
    expect((await mq.casesFor(await actor(u.groupMod))).some((x) => x.id === c.id)).toBe(true);
    expect((await mq.casesFor(await actor(u.outsider))).some((x) => x.id === c.id)).toBe(false);
    // Opening it again merges into the same open case.
    const again = await mq.openCase({ targetType: "group_post", targetId: p.id, reason: "ai", flags: ["ai:test"] });
    expect(again!.id).toBe(c.id);
    expect(again!.flags).toEqual(expect.arrayContaining(["under-18", "ai:test"]));
    // A human approves it: visible, case closed, audit row.
    expect(await mq.decide(await actor(u.groupMod), c.id, "approve")).toEqual({ ok: true });
    expect((await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, p.id)))[0].status).toBe("visible");
    expect(await auditFor(p.id)).toContain("mod.approve");
    expect(await mq.decide(await actor(u.groupMod), c.id, "hide")).toMatchObject({ ok: false });
  });

  it("nobody judges their own content", async () => {
    const p = await post(u.groupMod.id, "My own post");
    const c = (await mq.openCase({ targetType: "group_post", targetId: p.id, reason: "report", report: true }))!;
    expect(await mq.canDecide(await actor(u.groupMod), c)).toBe(false);
    expect(await mq.decide(await actor(u.groupMod), c.id, "dismiss")).toMatchObject({ ok: false });
    expect(await mq.decide(await actor(u.parishAdmin), c.id, "dismiss")).toEqual({ ok: true });
  });

  it("escalates group -> unit -> parent units, by hand, and the right people decide at each step", async () => {
    const p = await post(u.author.id, "Escalate me");
    let c = (await mq.openCase({ targetType: "group_post", targetId: p.id, reason: "report", report: true }))!;
    expect(await mq.escalate(c, u.groupMod.id)).toBe(true);
    c = await caseOf(p.id);
    expect(c).toMatchObject({ level: "unit", routeUnitId: parish.id });
    expect(await mq.canDecide(await actor(u.groupMod), c)).toBe(false);
    expect(await mq.canDecide(await actor(u.parishAdmin), c)).toBe(true);
    expect(await mq.escalate(c, u.parishAdmin.id)).toBe(true);
    c = await caseOf(p.id);
    expect(c.routeUnitId).toBe(diocese.id);
    expect(await mq.canDecide(await actor(u.parishAdmin), c)).toBe(false);
    expect(await mq.canDecide(await actor(u.dioAdmin), c)).toBe(true);
    expect(await auditFor(p.id)).toEqual(expect.arrayContaining(["mod.escalate"]));
  });

  it("escalates automatically when nobody decides within the window", async () => {
    const p = await post(u.author.id, "Nobody looked");
    const c = (await mq.openCase({ targetType: "group_post", targetId: p.id, reason: "report", report: true }))!;
    await db.update(schema.moderationCases).set({ createdAt: new Date(Date.now() - 3 * 86_400_000) }).where(eq(schema.moderationCases.id, c.id));
    expect(await mq.escalateStaleCases()).toBeGreaterThanOrEqual(1);
    expect((await caseOf(p.id)).level).toBe("unit");
  });

  it("hide and remove change the content; warn records a warning; suspend blocks the member and signs them out", async () => {
    const mod = await actor(u.parishAdmin);
    const a = await post(u.author.id, "Hide me"); const ca = (await mq.openCase({ targetType: "group_post", targetId: a.id, reason: "report", report: true }))!;
    expect(await mq.decide(mod, ca.id, "hide")).toEqual({ ok: true });
    expect((await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, a.id)))[0].status).toBe("held");

    const b = await post(u.author.id, "Remove me"); const cb = (await mq.openCase({ targetType: "group_post", targetId: b.id, reason: "report", report: true }))!;
    expect(await mq.decide(mod, cb.id, "remove")).toEqual({ ok: true });
    expect((await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, b.id)))[0].status).toBe("removed");

    const w = await post(u.author.id, "Warn me"); const cw = (await mq.openCase({ targetType: "group_post", targetId: w.id, reason: "report", report: true }))!;
    expect(await mq.decide(mod, cw.id, "warn", { reason: "Be kind" })).toEqual({ ok: true });
    const [after] = await db.select().from(schema.users).where(eq(schema.users.id, u.author.id));
    expect(after.warningCount).toBe(1);
    expect((await db.select().from(schema.memberSanctions).where(and(eq(schema.memberSanctions.userId, u.author.id), eq(schema.memberSanctions.kind, "warn")))).length).toBe(1);

    await db.insert(schema.sessions).values({ id: `t-${fx.stamp}`, userId: u.author.id, expiresAt: new Date(Date.now() + 86_400_000) });
    expect(await db.select().from(schema.sessions).where(eq(schema.sessions.userId, u.author.id))).toHaveLength(1);
    const s = await post(u.author.id, "Suspend me"); const cs = (await mq.openCase({ targetType: "group_post", targetId: s.id, reason: "report", report: true }))!;
    expect(await mq.decide(mod, cs.id, "suspend", { days: 3 })).toEqual({ ok: true });
    const [sus] = await db.select().from(schema.users).where(eq(schema.users.id, u.author.id));
    expect(sus.status).toBe("suspended");
    expect(sus.suspendedUntil!.getTime()).toBeGreaterThan(Date.now() + 2 * 86_400_000);
    expect(await db.select().from(schema.sessions).where(eq(schema.sessions.userId, u.author.id))).toHaveLength(0);
    // Every decision is in the audit log.
    for (const [id, action] of [[a.id, "mod.hide"], [b.id, "mod.remove"], [w.id, "mod.warn"], [s.id, "mod.suspend"]]) expect(await auditFor(id)).toContain(action);
    // The suspension lifts itself once it has run out.
    await db.update(schema.users).set({ suspendedUntil: new Date(Date.now() - 1000) }).where(eq(schema.users.id, u.author.id));
    await mq.escalateStaleCases();
    expect((await db.select().from(schema.users).where(eq(schema.users.id, u.author.id)))[0].status).toBe("verified");
  });

  it("member reports: one per member, a case for the moderators, and three reports hide the item", async () => {
    const p = await post(u.author.id, "Message me privately on another app");
    expect(await mq.fileReport(u.r1.id, "group_post", p.id, "contact details")).toBe("filed");
    expect(await mq.fileReport(u.r1.id, "group_post", p.id, "again")).toBe("duplicate");
    expect(await mq.fileReport(u.r2.id, "group_post", p.id, null)).toBe("filed");
    expect((await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, p.id)))[0].status).toBe("visible");
    expect(await mq.fileReport(u.r3.id, "group_post", p.id, null)).toBe("filed");
    expect((await db.select().from(schema.groupPosts).where(eq(schema.groupPosts.id, p.id)))[0].status).toBe("held");
    const c = await caseOf(p.id);
    expect(c).toMatchObject({ reportCount: 3, status: "open", level: "group" });
    expect(await auditFor(p.id)).toContain("mod.auto-hide");
    expect(await mq.fileReport(u.r1.id, "group_post", crypto.randomUUID(), null)).toBe("gone");
  });

  it("profiles can be reported and are routed to the member's home unit", async () => {
    const c = (await mq.openCase({ targetType: "profile", targetId: u.minor.id, reason: "report", report: true }))!;
    expect(c).toMatchObject({ level: "unit", routeUnitId: parish.id, subjectUserId: u.minor.id });
    expect(await mq.decide(await actor(u.parishAdmin), c.id, "hide")).toEqual({ ok: true });
    expect((await db.select().from(schema.users).where(eq(schema.users.id, u.minor.id)))[0].profileHidden).toBe(true);
  });
});
