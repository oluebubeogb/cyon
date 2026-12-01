/** Idempotent seed: national CYON unit, 9 provinces, 59 dioceses, default pages, leadership, interests, rosary, feasts. */
import { db, schema, sql } from "@/db";
import { and, eq, count } from "drizzle-orm";
import unitsJson from "./units.json";
import { seedRows } from "./rosary-texts";
import { promoteIfListed, superAdminUsernames } from "@/lib/auth";
import { importContent } from "./content";

async function upsertUnit(v: { level: "national" | "province" | "diocese"; name: string; shortName?: string; slug: string; parentId: string | null; parentPath: string; sortOrder: number; patron?: string }) {
  const where = v.parentId ? and(eq(schema.units.parentId, v.parentId), eq(schema.units.slug, v.slug)) : eq(schema.units.level, "national");
  const [found] = await db.select().from(schema.units).where(where);
  if (found) return found;
  const id = crypto.randomUUID();
  const [u] = await db.insert(schema.units).values({
    id, level: v.level, name: v.name, shortName: v.shortName, slug: v.slug, parentId: v.parentId,
    path: `${v.parentPath}${id}/`, depth: v.parentPath.split("/").filter(Boolean).length, sortOrder: v.sortOrder, patron: v.patron,
  }).returning();
  return u;
}

export const CYON_FACTS = {
  name: "Catholic Youth Organisation of Nigeria",
  short: "CYON",
  founded: "1985",
  ratified: "1987",
  founder: "the late Most Rev. Gabriel Ganaka",
  motto: "Let your light shine",
  slogan: "For God and for youth",
  response: "Through Christ",
  anthem: "Arise and Shine",
  secretariat: "Catholic Secretariat of Nigeria, Plot 459 Cadastral Zone B2, Durumi Phase 1, Abuja",
  president: "Gosife Kizito Eze",
  presidentTerm: "2024–2028",
};

const NATIONAL_PAGES = {
  about: { title: "About CYON", body: `The **Catholic Youth Organisation of Nigeria (CYON)** is the umbrella body for Catholic young people in Nigeria. It brings young Catholics together in every province, diocese, deanery, parish and station to grow in faith, friendship, leadership and service.

- **Motto:** *${CYON_FACTS.motto}* (Matthew 5:16)
- **Slogan:** *${CYON_FACTS.slogan}*, and the response: *${CYON_FACTS.response}*
- **Anthem:** *${CYON_FACTS.anthem}*
- **National Secretariat:** ${CYON_FACTS.secretariat}
- **National President (${CYON_FACTS.presidentTerm}):** ${CYON_FACTS.president}

CYON is open to young men and women alike. Everyone is welcome to join this site, whatever their age; members under the minimum profile age simply stay hidden from other members.

*Admins: tap **Edit** to update this text.*` },
  history: { title: "Our history", body: `CYON was founded in **${CYON_FACTS.founded}** by the **Catholic Bishops' Conference of Nigeria (CBCN)** under ${CYON_FACTS.founder}, and was ratified in **${CYON_FACTS.ratified}**. It gathered the many Catholic youth societies in Nigerian parishes into one national organisation, under the guidance of the bishops, chaplains and patrons.

*Admins: tap **Edit** to add milestones, past national presidents and chaplains.*` },
  patron: { title: "Motto, slogan and anthem", body: `**Motto:** *${CYON_FACTS.motto}*

> "Your light must shine before others, that they may see your good deeds and glorify your heavenly Father." (Matthew 5:16)

**Slogan:** *${CYON_FACTS.slogan}!*, and everyone answers: *${CYON_FACTS.response}!*

**Anthem:** *${CYON_FACTS.anthem}*

*Admins: tap **Edit** to add the words of the anthem.*` },
};

const INTERESTS = [
  { slug: "faith", name: "Faith", icon: "✝️", summary: "Grow closer to Christ: the Mass, Scripture, the rosary and the saints.", body: "Faith is the heart of CYON. Love the Holy Mass, read Scripture, pray the rosary and learn from the saints, together.\n\n*Admins: edit this page to add retreats, catechism classes and prayer programmes.*" },
  { slug: "tech", name: "Tech", icon: "💻", summary: "Digital skills, coding and staying safe online.", body: "Learn digital skills together: phone and computer basics, coding clubs, design, and how to stay safe online.\n\n*Admins: edit this page to add programmes, mentors and resources.*" },
  { slug: "wellbeing", name: "Wellbeing", icon: "🌿", summary: "Health, care and someone to talk to: our chaplains, patrons and matrons.", body: "Your wellbeing matters. Talk to your chaplain, patron or matron about anything that worries you. Find tips on health, rest, friendship and prayer.\n\nIf you are in danger right now, tell a trusted adult or call **112**.\n\n*Admins: edit this page to add local helplines and programmes.*" },
  { slug: "leadership", name: "Leadership", icon: "⭐", summary: "Serve, lead and speak up with confidence.", body: "Grow as a servant leader: run meetings, plan events, speak in public and serve your parish and community.\n\n*Admins: edit this page to add trainings and opportunities.*" },
  { slug: "sports", name: "Sports & culture", icon: "⚽", summary: "Football, drama, music, quiz and cultural days.", body: "Inter-parish football, drama, choir competitions, quiz and cultural days.\n\n*Admins: edit this page to add fixtures and programmes.*" },
];

/** Fixed-date Church and youth days (moveable feasts such as Christ the King are added by admins). */
function feasts(year: number) {
  const d = (m: number, day: number) => new Date(Date.UTC(year, m - 1, day, 8, 0));
  return [
    { title: "Mary, Mother of God (New Year)", startsAt: d(1, 1) },
    { title: "St John Bosco, friend of the young", startsAt: d(1, 31) },
    { title: "St Joseph", startsAt: d(3, 19) },
    { title: "International Youth Day", startsAt: d(8, 12) },
    { title: "Our Lady, Queen of Nigeria", startsAt: d(10, 1) },
    { title: "Our Lady of the Rosary", startsAt: d(10, 7) },
    { title: "All Saints", startsAt: d(11, 1) },
    { title: "The Immaculate Conception", startsAt: d(12, 8) },
    { title: "Christmas", startsAt: d(12, 25) },
  ];
}

export async function seed() {
  const national = await upsertUnit({ level: "national", name: "Catholic Youth Organisation of Nigeria", shortName: "National", slug: "national", parentId: null, parentPath: "/", sortOrder: 0 });
  if (national.name !== CYON_FACTS.name && national.name.includes("CYON")) await db.update(schema.units).set({ name: CYON_FACTS.name, patron: null }).where(eq(schema.units.id, national.id));
  // National leadership (editable in the app): the elected president is seeded; chaplain, patron and matron are added by admins.
  const [{ n: leaders }] = await db.select({ n: count() }).from(schema.carers).where(eq(schema.carers.unitId, national.id));
  if (Number(leaders) === 0) await db.insert(schema.carers).values({ unitId: national.id, role: "executive", title: "National President", name: CYON_FACTS.president, note: `${CYON_FACTS.presidentTerm}, from Awka Diocese`, sortOrder: 0 });
  let pi = 0; let nd = 0;
  for (const p of unitsJson.provinces) {
    const prov = await upsertUnit({ level: "province", name: p.name, shortName: p.shortName, slug: p.slug, parentId: national.id, parentPath: national.path, sortOrder: pi++ });
    let di = 0;
    for (const d of p.dioceses) {
      await upsertUnit({ level: "diocese", name: d.name, shortName: d.shortName, slug: d.slug, parentId: prov.id, parentPath: prov.path, sortOrder: d.metropolitan ? 0 : ++di });
      nd++;
    }
  }
  for (const [kind, v] of Object.entries(NATIONAL_PAGES)) {
    await db.insert(schema.pages).values({ unitId: national.id, kind, title: v.title, body: v.body }).onConflictDoNothing();
  }
  let order = 0;
  for (const i of INTERESTS) await db.insert(schema.interests).values({ ...i, sortOrder: order++ }).onConflictDoNothing();

  const [{ n: textCount }] = await db.select({ n: count() }).from(schema.rosaryTexts);
  if (Number(textCount) === 0) {
    await db.insert(schema.rosaryTexts).values(seedRows().map((r) => ({ ...r, version: 1 })));
  }

  const [{ n: feastCount }] = await db.select({ n: count() }).from(schema.events).where(and(eq(schema.events.unitId, national.id), eq(schema.events.isFeast, true)));
  if (Number(feastCount) === 0) {
    const y = new Date().getFullYear();
    for (const year of [y, y + 1]) {
      await db.insert(schema.events).values(feasts(year).map((f) => ({ ...f, unitId: national.id, allDay: true, isFeast: true, cascadeDown: true, description: "Celebrate with your parish today." })));
    }
  }

  // Super-admins sign up like everyone else; anyone already registered under a listed username is promoted here.
  for (const name of superAdminUsernames()) {
    const [existing] = await db.select().from(schema.users).where(eq(schema.users.username, name));
    if (existing) await promoteIfListed(existing);
  }
  console.log(`[seed] national + ${pi} provinces + ${nd} dioceses ready`);

  // Bible text and lectionary citations bundled in data/ (skipped when unchanged).
  await importContent();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await seed();
  await sql.end();
}
