import { db, schema } from "@/db";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { DEFAULT_BLOCKED, DEFAULT_WELLBEING } from "./moderation";

export const DEFAULT_SETTINGS = {
  siteName: "Catholic Youth Organisation of Nigeria",
  shortName: "CYON",
  tagline: "For God and for youth. Through Christ!",
  heroTitle: "Catholic Youth Organisation of Nigeria",
  heroSubtitle: "One family of young Catholics in every province, diocese, deanery, parish and station: praying, serving and letting our light shine.",
  heroImage: "/images/cyon-hero-1600.webp",
  motto: "Let your light shine",
  slogan: "For God and for youth",
  sloganResponse: "Through Christ",
  anthem: "Arise and Shine",
  founded: "Founded in 1985 by the Catholic Bishops' Conference of Nigeria under the late Most Rev. Gabriel Ganaka; ratified in 1987.",
  secretariat: "Catholic Secretariat of Nigeria, Plot 459 Cadastral Zone B2, Durumi Phase 1, Abuja",
  nationalPresident: "Gosife Kizito Eze (2024–2028)",
  footerText: "Catholic Youth Organisation of Nigeria (CYON), under the Catholic Bishops' Conference of Nigeria. Photos are shared with consent.",
  /** Members younger than this are never shown to other members or the public (server-enforced). */
  profileMinAge: 13,
  /** Hours before an untouched moderation case moves up a level. */
  moderationEscalateHours: 48,
  prayerWallPublic: false,
  strictModeration: true,
  blockedWords: DEFAULT_BLOCKED,
  wellbeingWords: DEFAULT_WELLBEING,
  aiEnabled: true,
  aiMonthlyBudgetUsd: Number(process.env.AI_MONTHLY_BUDGET_USD ?? 20),
  aiCostPerSecondUsd: 0.0014,
  models: {
    moderation: "meta/meta-llama-3-8b-instruct",
    translate: "meta/meta-llama-3-70b-instruct",
    altText: "yorickvp/llava-13b",
    /** Optional AI answer above search results (built only from results the searcher can see). */
    search: "meta/meta-llama-3-70b-instruct",
    tts: { en: "", ig: "", yo: "", ha: "" } as Record<string, string>,
  },
  lastBackupAt: null as string | null,
};
export type Settings = typeof DEFAULT_SETTINGS;

/** Whole years 0-99; anything invalid falls back to the default of 13. */
export function clampMinAge(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return DEFAULT_SETTINGS.profileMinAge;
  return Math.max(0, Math.min(99, Math.round(n)));
}

export const getSettings = cache(async (): Promise<Settings> => {
  try {
    const rows = await db.select().from(schema.siteSettings);
    const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const r of rows) s[r.key] = r.value;
    const out = s as Settings;
    // Older installs may still point at the removed painting.
    if (typeof out.heroImage !== "string" || out.heroImage.includes("virgin-in-prayer") || out.heroImage.includes("mary-hero")) out.heroImage = DEFAULT_SETTINGS.heroImage;
    out.profileMinAge = clampMinAge(out.profileMinAge);
    out.models = { ...DEFAULT_SETTINGS.models, ...(out.models ?? {}), tts: { ...DEFAULT_SETTINGS.models.tts, ...(out.models?.tts ?? {}) } };
    return out;
  } catch {
    return { ...DEFAULT_SETTINGS, models: { ...DEFAULT_SETTINGS.models, tts: { ...DEFAULT_SETTINGS.models.tts } } };
  }
});

export async function setSetting(key: keyof Settings, value: unknown, by?: string) {
  await db.insert(schema.siteSettings).values({ key, value: value as object, updatedBy: by ?? null })
    .onConflictDoUpdate({ target: schema.siteSettings.key, set: { value: value as object, updatedBy: by ?? null, updatedAt: new Date() } });
}

export async function getSettingRaw(key: string) {
  const [r] = await db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, key));
  return r?.value;
}
