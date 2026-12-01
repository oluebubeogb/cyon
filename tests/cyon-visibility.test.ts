import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  DEFAULT_PROFILE_MIN_AGE, NEUTRAL_LABEL, canSeeProfile, latestVisibleBirthYear, meetsMinAge, minPossibleAge, publicPerson,
} from "@/lib/profile-visibility";
import { clampMinAge, DEFAULT_SETTINGS } from "@/lib/settings";
import { visibleFields } from "@/lib/profile";
import { fixture } from "./helpers/cyon-fixture";

// ---------- Rule 6, pure ----------
describe("profile visibility threshold (pure)", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  const p = (birthYear: number | null, extra: { profileHidden?: boolean } = {}) => ({ id: "s", birthYear, ...extra });

  it("defaults to 13", () => {
    expect(DEFAULT_PROFILE_MIN_AGE).toBe(13);
    expect(DEFAULT_SETTINGS.profileMinAge).toBe(13);
    expect(NEUTRAL_LABEL).toBe("CYON member");
  });
  it("is conservative with only a year of birth: the youngest possible age counts", () => {
    expect(minPossibleAge(2012, now)).toBe(13);
    expect(latestVisibleBirthYear(13, now)).toBe(2012);
    expect(meetsMinAge(2012, 13, now)).toBe(true);  // at least 13 all year
    expect(meetsMinAge(2013, 13, now)).toBe(false); // might still be 12
    expect(meetsMinAge(null, 13, now)).toBe(false); // unknown: hidden
  });
  it("at the default, under-13s are hidden from others and the public, but not from themselves", () => {
    expect(canSeeProfile(p(2013), { id: "other" }, 13, now)).toBe(false);
    expect(canSeeProfile(p(2013), null, 13, now)).toBe(false);
    expect(canSeeProfile(p(2013), { id: "s" }, 13, now)).toBe(true);
    expect(canSeeProfile(p(2000), { id: "other" }, 13, now)).toBe(true);
  });
  it("follows a changed threshold", () => {
    expect(canSeeProfile(p(2010), { id: "x" }, 13, now)).toBe(true);
    expect(canSeeProfile(p(2010), { id: "x" }, 16, now)).toBe(false);
    expect(canSeeProfile(p(2009), { id: "x" }, 16, now)).toBe(true);
    expect(canSeeProfile(p(2020), { id: "x" }, 5, now)).toBe(true);
    expect(canSeeProfile(p(null), { id: "x" }, 0, now)).toBe(true); // 0 switches the age rule off
  });
  it("a moderator's hide beats age", () => expect(canSeeProfile(p(1990, { profileHidden: true }), { id: "x" }, 13, now)).toBe(false));
  it("bylines use the neutral label for hidden people", () => {
    const kid = { id: "k", username: "kid", displayName: "Kid", avatarImage: "a.webp", birthYear: 2016 };
    expect(publicPerson(kid, { id: "x" }, 13, now)).toEqual({ id: null, username: null, displayName: NEUTRAL_LABEL, avatarImage: null, hidden: true });
    expect(publicPerson(kid, { id: "k" }, 13, now).displayName).toBe("Kid");
  });
  it("clamps the admin setting to 0-99 (invalid -> 13)", () => {
    expect(clampMinAge("16")).toBe(16); expect(clampMinAge(-3)).toBe(0); expect(clampMinAge(140)).toBe(99); expect(clampMinAge("abc")).toBe(13);
  });
  it("optional fields follow their own privacy; minors never show contact fields to others", () => {
    const f = { location: { value: "Umuahia", vis: "members" as const }, phone: { value: "0803", vis: "public" as const }, school: { value: "FGC", vis: "private" as const } };
    expect(visibleFields(f, { self: false, signedIn: false, subjectIsMinor: false }).map((x) => x.key)).toEqual(["phone"]);
    expect(visibleFields(f, { self: false, signedIn: true, subjectIsMinor: false }).map((x) => x.key).sort()).toEqual(["location", "phone"]);
    expect(visibleFields(f, { self: false, signedIn: true, subjectIsMinor: true }).map((x) => x.key)).toEqual(["location"]);
    expect(visibleFields(f, { self: true, signedIn: true, subjectIsMinor: true }).length).toBe(3);
  });
});

// ---------- Rule 6 against the database: directory, group lists, bylines, search ----------
describe.skipIf(!process.env.DATABASE_URL)("profile visibility threshold (database, server-side)", () => {
  const fx = fixture("tv");
  let people: typeof import("@/lib/people"); let feed: typeof import("@/lib/group-feed"); let groups: typeof import("@/lib/groups");
  let settings: typeof import("@/lib/settings"); let search: typeof import("@/lib/search");
  let before: unknown;
  const u = {} as Record<"adult" | "teen" | "child", typeof schema.users.$inferSelect>;
  let groupId = "";

  beforeAll(async () => {
    people = await import("@/lib/people"); feed = await import("@/lib/group-feed"); groups = await import("@/lib/groups");
    settings = await import("@/lib/settings"); search = await import("@/lib/search");
    before = await settings.getSettingRaw("profileMinAge");
    await settings.setSetting("profileMinAge", 13);
    const parish = await fx.unit(await fx.root(), "parish", "Vis Parish");
    u.adult = await fx.user("Adult", fx.year - 25, parish);
    u.teen = await fx.user("Teen", fx.year - 15, parish);   // youngest possible age 14
    u.child = await fx.user("Child", fx.year - 10, parish); // youngest possible age 9
    const g = await fx.group(parish, "Vis Group", "public", u.adult.id);
    groupId = g.id;
    for (const x of Object.values(u)) await fx.member(g.id, x.id);
  });
  afterAll(async () => {
    if (before === undefined) await db.delete(schema.siteSettings).where(eq(schema.siteSettings.key, "profileMinAge"));
    else await settings.setSetting("profileMinAge", before);
    await fx.cleanup();
  });

  const names = (rows: { displayName: string }[]) => rows.map((r) => r.displayName.split(" ")[0]).sort();

  it("default 13: the directory lists adult and teen, never the child", async () => {
    expect(names(await people.memberDirectory(fx.stamp))).toEqual(["Adult", "Teen"]);
  });
  it("default 13: group member lists count the child without a name", async () => {
    const list = await feed.groupMemberList((await groups.getGroup(groupId))!, u.adult.id);
    expect(list.shown.map((m) => m.name.split(" ")[0]).sort()).toEqual(["Adult", "Teen"]);
    expect(list.hiddenCount).toBe(1);
    expect(list.hiddenIds).toEqual([u.child.id]);
    // The child still sees themself.
    const own = await feed.groupMemberList((await groups.getGroup(groupId))!, u.child.id);
    expect(own.shown.some((m) => m.id === u.child.id)).toBe(true);
  });
  it("default 13: bylines show the neutral label", async () => {
    const m = await people.peopleFor([u.child.id, u.teen.id], { id: u.adult.id });
    expect(m.get(u.child.id)?.displayName).toBe(NEUTRAL_LABEL);
    expect(m.get(u.child.id)?.username).toBeNull();
    expect(m.get(u.teen.id)?.hidden).toBe(false);
  });
  it("default 13: people search never returns the child", async () => {
    const r = await search.search({ id: u.adult.id } as never, `Child ${fx.stamp}`, { type: "people" });
    expect((r.hits.people ?? []).some((h) => h.title.startsWith("Child"))).toBe(false);
    const t = await search.search({ id: u.adult.id } as never, `Teen ${fx.stamp}`, { type: "people" });
    expect((t.hits.people ?? []).some((h) => h.title.startsWith("Teen"))).toBe(true);
  });

  it("after the super-admin raises it to 16, the teen disappears at once (no restart)", async () => {
    await settings.setSetting("profileMinAge", 16);
    expect(names(await people.memberDirectory(fx.stamp))).toEqual(["Adult"]);
    const list = await feed.groupMemberList((await groups.getGroup(groupId))!, u.adult.id);
    expect(list.hiddenCount).toBe(2);
    expect((await people.peopleFor([u.teen.id], { id: u.adult.id })).get(u.teen.id)?.displayName).toBe(NEUTRAL_LABEL);
  });
  it("after lowering it to 8, the child is listed too", async () => {
    await settings.setSetting("profileMinAge", 8);
    expect(names(await people.memberDirectory(fx.stamp))).toEqual(["Adult", "Child", "Teen"]);
    expect((await feed.groupMemberList((await groups.getGroup(groupId))!, u.adult.id)).hiddenCount).toBe(0);
  });
  it("a moderator's profile hide removes an adult from every list", async () => {
    await settings.setSetting("profileMinAge", 13);
    await db.update(schema.users).set({ profileHidden: true }).where(eq(schema.users.id, u.adult.id));
    expect(names(await people.memberDirectory(fx.stamp))).toEqual(["Teen"]);
    await db.update(schema.users).set({ profileHidden: false }).where(eq(schema.users.id, u.adult.id));
  });
});
