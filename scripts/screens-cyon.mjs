/**
 * Screenshots of the CYON app at desktop and phone width into /workspace/cyon-shots (or SHOTS_DIR).
 * Needs the app running (BASE, default http://localhost:3200), the demo seed and the dev super-admin:
 *   npm run seed:demo && npx tsx --env-file=.env scripts/dev-superadmin.ts && node scripts/screens-cyon.mjs
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import postgres from "postgres";

const BASE = process.env.BASE ?? "http://localhost:3200";
const OUT = process.env.SHOTS_DIR ?? "/workspace/cyon-shots";
const ADMIN = { user: process.env.ADMIN_USER ?? "oluebube", pass: process.env.ADMIN_PASS ?? "cyon-admin-2026" };
const MEMBER = { user: "somto.e", pass: "P@ssw0rd" };
mkdirSync(OUT, { recursive: true });

const db = postgres(process.env.DATABASE_URL ?? "postgres://app@localhost:5433/cyon");
const [football] = await db`select id from groups where name = 'Mater Dei Youth Football' limit 1`;
await db.end();
if (!football) throw new Error("Load the demo seed first (npm run seed:demo).");

const SIZES = { desktop: { width: 1280, height: 860 }, phone: { width: 390, height: 844 } };
const browser = await chromium.launch({ channel: "chrome", headless: true });

async function session(who, size) {
  const ctx = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: size === "phone" ? 2 : 1, isMobile: size === "phone", hasTouch: size === "phone", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  // Keep the "install the app" banner out of the pictures.
  await page.addInitScript(() => { try { localStorage.setItem("cyon-install-dismissed", "1"); } catch {} });
  if (who) {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill("#identifier", who.user);
    await page.fill("#password", who.pass);
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }), page.locator("form button[type=submit], form button:has-text('Sign in')").first().click()]);
  }
  return { ctx, page };
}

async function shot(page, name, url, opts = {}) {
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
  if (opts.waitFor) await page.locator(opts.waitFor).first().waitFor({ timeout: 15000 });
  // Scroll through once so scroll-triggered reveals have run, then back to the top.
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(900); // let entrance animations settle
  if (opts.scrollTo) { await page.locator(opts.scrollTo).first().scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -90)); await page.waitForTimeout(400); }
  const path = `${OUT}/${name}.png`;
  await page.screenshot({ path, fullPage: !opts.viewportOnly });
  console.log("saved", path);
}

for (const size of ["desktop", "phone"]) {
  const anon = await session(null, size);
  await shot(anon.page, `01-home-${size}`, "/");
  await shot(anon.page, `02-unit-page-${size}`, "/owerri-province/umuahia-diocese", { waitFor: "[data-testid=leadership]" });
  await anon.ctx.close();

  const member = await session(MEMBER, size);
  await shot(member.page, `03-member-profile-${size}`, "/members/adaeze.k", { waitFor: "[data-testid=member-profile]" });
  await shot(member.page, `04-group-page-${size}`, `/groups/${football.id}`, { waitFor: "[data-testid=group-feed]" });
  await member.ctx.close();

  const admin = await session(ADMIN, size);
  await shot(admin.page, `05-moderation-queue-${size}`, "/admin/moderation", { waitFor: "[data-testid=moderation-queue]" });
  await shot(admin.page, `06-visibility-age-setting-${size}`, "/admin/settings#profile-age", { waitFor: "[data-testid=profile-age-setting]", scrollTo: "[data-testid=profile-age-setting]", viewportOnly: true });
  await admin.ctx.close();
}
await browser.close();
