# CYON build notes (resume here)

Source: copied from /workspace/projects/mary-league (never edit that folder). Fresh git history.

## Local setup (isolated from Mary League)
- Port 3200 (Mary League uses 3100), APP_URL=http://localhost:3200
- Postgres: localhost:5433, database `cyon` (user app)
- Redis: localhost:6380 DB index 2; BullMQ queue name `cyon`
- Media dir: /workspace/cyon-media

## Progress
- [x] Copy, git init, env, db created
- [x] Recolour tokens: marian->brand (#0D7A36), navy->ink (#13261A), sky->sage, gold #BBA060 (+gold-dark #7A6428 for text), mist off-white green. Cookie/localStorage prefixes mlg->cyon (cookies are shared across ports on localhost!)
- [x] Removed Mary League e2e/screens round scripts (new: scripts/screens-cyon.mjs)

## Plan / decisions
- Leadership (user change 6:06 PM): Chaplain + Patron (adult person) + Matron + editable list of elected executives. All live in `carers` table; role enum chaplain|patron|matron|executive, `title` holds office for executives, `sort_order`.
  `units.patron` column stays = patron SAINT text.
- Visibility rule: setting `profileMinAge` (default 13). Year of birth only -> conservative: visible iff birth_year <= currentYear - minAge - 1 (unknown birth year = hidden). Only the member themself sees a hidden profile on public surfaces; admin tools (moderation/approvals/users) still show names. Neutral label "CYON member". lib: src/lib/profile-visibility.ts
- Moderation: unified `moderation_cases` table (open case per target), routed to group admins (group content) or unit admins, escalation group->unit->parent unit (manual button + auto after 48h in hourly job). Actions approve/hide/remove/warn/suspend recorded in audit_log + member_sanctions.
- Groups: groups.visibility public|private|invite, category, official; group_posts (+comments targetType group_post), group_events; group_members.status adds 'invited'.
- [x] Schema + migration drizzle/0007_cyon.sql; settings (CYON facts, profileMinAge, moderationEscalateHours); seed rebrand (national pages, president seeded as executive)
- [x] src/lib/profile-visibility.ts (pure), src/lib/people.ts (server), bylines masked in content.ts (comments, prayers) and news
- [x] src/lib/modqueue.ts: openCase/locate/canDecide/casesFor/decide/escalate/escalateStaleCases; community actions use it; worker opens cases (AI flags, photos)
- [x] Leadership: src/lib/leadership.ts, Manage.tsx editor, Carers.tsx card
- [x] Groups: create by any verified member (own unit chain), public/private/invite-only, official flag (unit admins), moderators, feed (group_posts + comments), events, member list following the age rule; group home /groups/<id>, chat moved to /groups/<id>/chat. Join rules live in `joinGroup()` (src/lib/groups.ts).
- [x] Profiles: /members directory (`memberDirectory()` in src/lib/people.ts), /members/<username>, profile editor in My account with per-field privacy; minors' bio/avatar changes held as pending + case; /media refuses hidden avatars to others.
- [x] Moderation UI: /admin/moderation (admins), /moderation (group moderators), ReportButton everywhere; `fileReport()` in modqueue (1 per member, auto-hide at 3, audit).
- [x] Super-admin setting: Admin → Settings → Profile visibility (#profile-age), escalation hours.
- [x] Rebrand sweep: wording (no girls-only text, they/them in copy), mail templates, privacy page, signup (any age 0–120, both genders), PWA banner, manifest, ical, link preview UA, docker-compose/.env.example names.
- [x] Logo: background removed from /workspace/cyon-logo.png -> public/brand/cyon-logo.png (+160/512); icons (src/app/icon.png, apple-icon.png, favicon.ico, public/icons/icon-*, maskable-*); hero images public/images/cyon-hero-{960,1600,2400,mobile-900}.webp, cyon-og-1200.jpg, public/email/cyon-hero-1200.jpg (all generated with PIL: green gradient + gold glow + crest). Mary images and rosary logo deleted; rosary-relay (Mary League photo) deleted.
- [x] Demo seed rebrand (src/seed/demo-data.ts + src/lib/seed-demo.ts `seedCommunity`): mixed-gender people incl. under-13s (nneka.i 2014, kamsi.e 2015), leadership with executives, 5 groups (public/private/invite), feed posts/comments/events, 4 open moderation cases. Remove also deletes the seed's cases.
- [x] scripts/dev-superadmin.ts: local super-admin oluebube / cyon-admin-2026.
- [x] Tests: tests/cyon-visibility|cyon-groups|cyon-moderation.test.ts (+ tests/helpers/cyon-fixture.ts); old tests updated (emails, seed email domain, private group, people search). 162 tests pass.
- [x] Bug found by tests: members directory subquery had an ambiguous "id" (fixed, uses "users"."id").
- [x] Build passes (fixed: "use server" file exported constants). Lint: 0 errors.
- [x] App running: `npx next start -H 0.0.0.0 -p 3200` + `npm run worker` (logs in run-logs/). Screenshots: node scripts/screens-cyon.mjs -> /workspace/cyon-shots.

## Known gaps / ideas
- src/seed/demo.ts (old tiny `db:seed:demo`) still has sample text; the real demo is `npm run seed:demo`.
- Some demo news/event copy is still rosary/Marian-flavoured (fine for a Catholic youth body, but could be replaced with youth-week/sports content).
- Group categories are fixed (interest, choir, committee, ministry, other); a "sports" category could be added.
- Lifting an expired suspension sets status back to "verified" (a member who was "pending" before would become verified).
- The anthem text itself is not included (only its title), since the official lyrics were not available.
