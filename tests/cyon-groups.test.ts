import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { NEUTRAL_LABEL } from "@/lib/profile-visibility";
import { fixture, type UnitRow, type UserRow } from "./helpers/cyon-fixture";

describe.skipIf(!process.env.DATABASE_URL)("groups: visibility, joining, roles, feed (database)", () => {
  const fx = fixture("tg");
  let lib: typeof import("@/lib/groups"); let feed: typeof import("@/lib/group-feed"); let auth: typeof import("@/lib/auth"); let settings: typeof import("@/lib/settings");
  let parish: UnitRow;
  const u = {} as Record<"owner" | "joiner" | "mod" | "kid" | "unitAdmin", UserRow>;
  const g = {} as Record<"pub" | "priv" | "inv", typeof schema.groups.$inferSelect>;
  const actor = async (x: UserRow) => auth.buildActor((await db.select().from(schema.users).where(eq(schema.users.id, x.id)))[0]);
  const row = async (k: keyof typeof g) => (await lib.getGroup(g[k].id))!;
  let before: unknown;

  beforeAll(async () => {
    lib = await import("@/lib/groups"); feed = await import("@/lib/group-feed"); auth = await import("@/lib/auth"); settings = await import("@/lib/settings");
    before = await settings.getSettingRaw("profileMinAge");
    await settings.setSetting("profileMinAge", 13);
    parish = await fx.unit(await fx.root(), "parish", "Group Parish");
    u.owner = await fx.user("Owner", fx.year - 30, parish);
    u.joiner = await fx.user("Joiner", fx.year - 17, parish, { gender: "male" });
    u.mod = await fx.user("Mod", fx.year - 22, parish, { gender: "female" });
    u.kid = await fx.user("Kid", fx.year - 9, parish);
    u.unitAdmin = await fx.user("UnitAdmin", fx.year - 40);
    await db.insert(schema.unitAdmins).values({ unitId: parish.id, userId: u.unitAdmin.id });
    g.pub = await fx.group(parish, "Football", "public", u.owner.id);
    g.priv = await fx.group(parish, "Bible Study", "private", u.owner.id);
    g.inv = await fx.group(parish, "Planning Committee", "invite", u.owner.id);
    for (const k of ["pub", "priv", "inv"] as const) await fx.member(g[k].id, u.owner.id, "admin");
    await fx.member(g.pub.id, u.mod.id, "moderator");
    await fx.member(g.pub.id, u.kid.id);
  });
  afterAll(async () => {
    if (before === undefined) await db.delete(schema.siteSettings).where(eq(schema.siteSettings.key, "profileMinAge"));
    else await settings.setSetting("profileMinAge", before);
    await fx.cleanup();
  });

  it("public groups: any signed-in member can read, and joining is instant", async () => {
    const v = await actor(u.joiner);
    expect((await lib.accessFor(v, await row("pub"))).canRead).toBe(true);
    expect((await lib.accessFor(null, await row("pub"))).canRead).toBe(false); // never the anonymous public
    expect(await lib.joinGroup(v, await row("pub"))).toBe("joined");
    expect(await lib.joinGroup(v, await row("pub"))).toBe("member");
    expect((await lib.accessFor(v, await row("pub"))).canPost).toBe(true);
  });
  it("private groups: hidden from non-members; joining creates a pending request", async () => {
    const v = await actor(u.joiner);
    expect((await lib.accessFor(v, await row("priv"))).canRead).toBe(false);
    expect(await lib.joinGroup(v, await row("priv"), "Please")).toBe("requested");
    expect(await lib.joinGroup(v, await row("priv"))).toBe("pending");
    const a = await lib.accessFor(v, await row("priv"));
    expect(a).toMatchObject({ canRead: false, status: "pending" });
  });
  it("invite-only groups: not searchable or joinable without an invitation; an invitation lets you in", async () => {
    const v = await actor(u.joiner);
    expect((await lib.searchGroups(`Planning Committee ${fx.stamp}`, { viewerId: u.joiner.id })).some((x) => x.id === g.inv.id)).toBe(false);
    expect((await lib.searchGroups(`Football ${fx.stamp}`, { viewerId: u.joiner.id })).some((x) => x.id === g.pub.id)).toBe(true);
    expect(await lib.joinGroup(v, await row("inv"))).toBe("invite-only");
    await fx.member(g.inv.id, u.joiner.id, "member", "invited");
    expect((await lib.searchGroups(`Planning Committee ${fx.stamp}`, { viewerId: u.joiner.id })).some((x) => x.id === g.inv.id)).toBe(true);
    expect((await lib.accessFor(v, await row("inv"))).status).toBe("invited");
    expect(await lib.joinGroup(v, await row("inv"))).toBe("joined");
    expect((await lib.accessFor(v, await row("inv"))).canRead).toBe(true);
  });
  it("roles: group admins and moderators moderate; unit admins above manage every group in their unit", async () => {
    const mod = await lib.accessFor(await actor(u.mod), await row("pub"));
    expect(mod).toMatchObject({ isModerator: true, isAdmin: false });
    const owner = await lib.accessFor(await actor(u.owner), await row("pub"));
    expect(owner).toMatchObject({ isModerator: true, isAdmin: true });
    const ua = await lib.accessFor(await actor(u.unitAdmin), await row("priv"));
    expect(ua).toMatchObject({ canRead: true, isAdmin: true });
    expect((await lib.accessFor(await actor(u.joiner), await row("pub"))).isModerator).toBe(false);
  });
  it("member lists follow the profile age rule (the 9-year-old is only counted)", async () => {
    const list = await feed.groupMemberList(await row("pub"), u.joiner.id);
    expect(list.shown.map((m) => m.id)).not.toContain(u.kid.id);
    expect(list.hiddenCount).toBe(1);
    expect(list.shown.find((m) => m.id === u.mod.id)?.role).toBe("moderator");
  });
  it("feed: posts and comments; a hidden member's byline is the neutral label", async () => {
    const [p1] = await db.insert(schema.groupPosts).values({ groupId: g.pub.id, authorId: u.kid.id, body: "Can I play?", status: "visible" }).returning();
    const [p2] = await db.insert(schema.groupPosts).values({ groupId: g.pub.id, authorId: u.owner.id, body: "Training at 4", status: "visible" }).returning();
    await db.insert(schema.groupPosts).values({ groupId: g.pub.id, authorId: u.joiner.id, body: "Held post", status: "held" });
    await db.insert(schema.comments).values({ targetType: "group_post", targetId: p2.id, unitId: parish.id, authorId: u.mod.id, body: "See you there", status: "visible" });
    const asJoiner = await feed.feedFor(g.pub.id, u.joiner.id);
    expect(asJoiner.find((p) => p.id === p1.id)?.author.displayName).toBe(NEUTRAL_LABEL);
    expect(asJoiner.find((p) => p.id === p2.id)?.comments[0].body).toBe("See you there");
    expect(asJoiner.some((p) => p.body === "Held post")).toBe(true); // the author sees their own held post
    const asOwner = await feed.feedFor(g.pub.id, u.owner.id);
    expect(asOwner.some((p) => p.body === "Held post")).toBe(false); // others don't, until approved
    const asKid = await feed.feedFor(g.pub.id, u.kid.id);
    expect(asKid.find((p) => p.id === p1.id)?.author.displayName).toBe(u.kid.displayName);
  });
  it("events: upcoming group events are listed in date order", async () => {
    const soon = new Date(Date.now() + 2 * 86_400_000), later = new Date(Date.now() + 9 * 86_400_000);
    await db.insert(schema.groupEvents).values([{ groupId: g.pub.id, title: "Cup final", startsAt: later }, { groupId: g.pub.id, title: "Training", startsAt: soon }]);
    expect((await feed.upcomingGroupEvents(g.pub.id)).map((e) => e.title)).toEqual(["Training", "Cup final"]);
  });
  it("membership rows record the role and status", async () => {
    const [m] = await db.select().from(schema.groupMembers).where(and(eq(schema.groupMembers.groupId, g.pub.id), eq(schema.groupMembers.userId, u.mod.id)));
    expect(m).toMatchObject({ role: "moderator", status: "active" });
  });
});
