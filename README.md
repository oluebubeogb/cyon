# Catholic Youth Organisation of Nigeria (CYON)

The website and installable app (PWA) for the **Catholic Youth Organisation of Nigeria**. It covers the national body, every ecclesiastical province and diocese, and drills down to deaneries, parishes and stations. It started from CYON codebase and keeps all of its features (units, news, events, galleries, prayers, rosary, Bible and readings, groups chat, email), rebranded and extended for a youth organisation of **boys and girls of any age**.

**Facts (all editable seed content, in Admin → Settings and the national About/History/Motto pages):** founded in **1985** by the Catholic Bishops' Conference of Nigeria under the late **Most Rev. Gabriel Ganaka**, constitution ratified in **1987**. Motto **"Let your light shine"**; slogan **"For God and for youth!"**, response **"Through Christ!"**; anthem **"Arise and Shine"**. National secretariat: Catholic Secretariat of Nigeria, Plot 459 Cadastral Zone B2, Durumi Phase 1, Abuja. National President 2024–2028: **Gosife Kizito Eze**. Defaults live in `src/lib/settings.ts` and `src/seed/index.ts` (`CYON_FACTS`).

What is new for CYON:

- **Brand.** The CYON crest (`/workspace/cyon-logo.png`, background removed into `public/brand/cyon-logo*.png`) is the site logo and the source of the favicon, the app icons (`src/app/icon.png`, `apple-icon.png`, `favicon.ico`, `public/icons/*`, maskable versions) and the hero/OG/email images. Theme: CYON gold `#BBA060` and green `#108C3F` with white; text uses darker shades for WCAG AA (`brand #0D7A36` is 5.45:1 on white, `gold-dark #7A6428` for gold text). All CYON blues are gone.
- **Anyone can join, at any age; both genders.** Gender is an optional profile field. The year of birth is still asked and kept private.
- **Member profiles** (`/members/<username>`, edit in My account → Profile): display name, picture, bio, units, groups, and optional fields (gender, town, school, occupation, interests, website, email, phone), **each with its own privacy** (Everyone / Signed-in members / Only me). Contact fields of under-18s are never shown to others. The **member directory** is `/members` (signed-in members).
- **Minimum age for profile visibility** (super-admin, Admin → Settings → *Profile visibility*, default **13**). Members below it are never shown to other members or the public: not in the directory, group member lists, people search or bylines, where they appear only as **"CYON member"** (no name, picture or link). It is enforced on the server (SQL filters and the byline helpers in `src/lib/profile-visibility.ts` / `src/lib/people.ts`), applies on the next request, and protects avatars too (`/media` refuses hidden members' pictures to others). Only the year of birth is stored, so someone born in year Y counts as the youngest they could be (Y+age+1 rule); an unknown year counts as hidden. A member always sees their own profile; moderators and admins see real names in admin tools.
- **Leadership of every unit:** a **Chaplain**, a **Patron** and a **Matron** (each an editable person with name, title, photo and contact fields with their own visibility), plus an editable, ordered list of **elected executives** (President, Vice President, Secretary, Treasurer, PRO…; any office can be typed). Edit under *Manage → Leadership*; shown in the *Leadership* card on the unit home.
- **Groups for everyone:** any verified member can create a group in one of their units: **public** (any signed-in member can read and join at once), **private** (members only; joining sends a request) or **invite-only** (hidden from search; members are invited). Unit admins can mark a group as an **official** unit group. Groups have admins and **moderators**, a **feed** of posts and comments, **events**, member lists (which follow the visibility age), and the existing chat.
- **Moderation** of profiles (bio and avatar changes), avatars, group posts, comments, news, gallery uploads, prayer requests and chat messages: members **report** anything; reports, held items and AI flags become **cases** in a queue routed to the right people (group moderators first for group content, then the unit's admins, then the units above), with **escalation** by hand or automatically after 48 hours (setting). Decisions: **approve, hide, remove, warn (hide + warning), suspend (remove + suspend for N days, signs them out), dismiss, escalate**. Three reports hide an item until a person decides. Everything is in the **audit log**. **Stricter defaults for minors:** posts, bio and avatar changes of under-18s are reviewed first. **AI is optional and only flags**; a person always decides. Queue: `/admin/moderation` (admins) or `/moderation` (group moderators).

Kept from the base: every unit gets its own pages at a clean address (home, about/history/patron saint or motto, news, events, galleries, prayers, leadership), admins edit content in the app, the rosary player in English, Igbo, Yoruba and Hausa (offline), Bible and daily readings, chat-style sign-up or Google, admins appointing the level below, unit pictures, email notifications, optional Replicate AI.

## Stack

| Part | Choice |
| --- | --- |
| Web | Next.js 16 (App Router, server actions), React 19, TypeScript, Tailwind CSS 4 |
| Data | PostgreSQL 16 + Drizzle ORM (migrations in `drizzle/`, CYON changes in `0007_cyon.sql`) |
| Jobs | Redis 7 + BullMQ, with a separate **worker** process (`src/worker`) for image variants, audio, AI jobs, hourly approval and moderation escalation |
| Media | Local disk volume (default), or any S3-compatible store (`STORAGE_DRIVER=s3`) |
| Auth | Username / email / phone + password (argon2id), optional Google OAuth, HTTP-only session cookie (`cyon_session`), rate-limited |
| PWA | `public/sw.js` + `src/app/manifest.ts` (name "Catholic Youth Organisation of Nigeria", short name "CYON", theme `#0D7A36`); crest icons in `src/app/` and `public/icons/` |

## Run locally

Requirements: Node 24, PostgreSQL 16+, Redis 7, ffmpeg (audio), Chrome for the screenshot script.

This copy runs **next to CYON app** on the same box, so it has its own port, database, Redis index, media folder and cookie names:

```bash
# .env (already present on this box)
APP_URL=http://localhost:3200
PORT=3200
DATABASE_URL=postgres://app@localhost:5433/cyon
REDIS_URL=redis://localhost:6380/2
SUPER_ADMIN_USERNAME=oluebube
MEDIA_DIR=/workspace/cyon-media
AUTH_SECRET=local-dev-cyon-secret-change-me

npm install
npm run db:migrate          # create/upgrade tables
npm run db:seed             # national + 9 provinces + 59 dioceses, CYON pages, interests, rosary texts, feasts, National President
npm run seed:demo           # optional demo content (see below); remove with npm run seed:demo:remove
npx tsx --env-file=.env scripts/dev-superadmin.ts   # local only: super-admin "oluebube" / "cyon-admin-2026"
npm run build
npx next start -H 0.0.0.0 -p 3200   # http://localhost:3200
npm run worker                       # second terminal (queue "cyon")
```

Health check: `curl localhost:3200/api/health`. Without Redis, background jobs run inline in the web process.

### Tests

```bash
npm test          # unit + database integration tests (needs DATABASE_URL; DB suites skip without it)
npm run lint
node scripts/screens-cyon.mjs   # app running + demo seed + dev super-admin: screenshots into /workspace/cyon-shots
```

CYON tests:
- `tests/cyon-visibility.test.ts`: the threshold at the default (13) and after changing it (16, 8), the conservative year-of-birth rule, unknown years, self-view, moderator hides, neutral bylines, per-field privacy, and the server-side directory, group member lists and people search following the live setting.
- `tests/cyon-groups.test.ts`: public / private / invite-only joining and reading, invite-only search, admin/moderator/unit-admin roles, member lists hiding under-age members, the feed (held posts, neutral bylines) and events.
- `tests/cyon-moderation.test.ts`: routing to group moderators and unit admins, nobody judging their own content, approve/hide/remove/warn/suspend (sessions cleared, suspension lifts itself), manual and automatic escalation group → unit → parent unit, one report per member and auto-hide after three, profile cases, and audit-log rows for every decision.

Screenshots (`scripts/screens-cyon.mjs`, desktop 1280×860 and phone 390×844): home, a unit page (Diocese of Umuahia), a member profile, a group page, the moderation queue and the visibility-age setting.

## Deploy on Coolify (VPS)

1. **DNS.** Add an `A` record for `cyon.example.ng` pointing at the VPS IP (plus an `AAAA` record if the VPS has IPv6).
2. **Create the resource.** In Coolify: *Project → New → Resource → Docker Compose* (from your Git repository). Use `docker-compose.yml` from the repo root and the build pack *Docker Compose*.
3. **Set the domain.** On the `web` service, set the domain to `https://cyon.example.ng:3000` (Coolify routes 443 to the container's port 3000 and issues the TLS certificate). Leave the other services without domains.
4. **Set environment variables** (*Environment Variables* tab). See `.env.example`.
   - Required:
     - `POSTGRES_PASSWORD`: a long random value.
     - `APP_URL=https://cyon.example.ng`
     - `SUPER_ADMIN_USERNAME=oluebube,anotheradmin`: comma-separated list of usernames (case-insensitive). There is **no super-admin password** in the environment: these people sign up on the site like everyone else, choosing one of the listed usernames (or picking it after "Continue with Google"), and become super-admin automatically on sign-up or next sign-in. Sign up with a listed username yourself straight after the first deploy so nobody else can take it.
     - `AUTH_SECRET`: a long random string (`openssl rand -base64 32`), used to sign short-lived Google sign-in cookies.
   - Optional: `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` (see *Continue with Google* below), `COOKIE_SECURE`.
   - Optional: `REPLICATE_API_TOKEN`, `AI_MONTHLY_BUDGET_USD` (default 20), `STORAGE_DRIVER` + `S3_*`.
5. **Deploy.**
   - The `web` container runs migrations and the idempotent seed on every start, then serves on port 3000. Its health check is `/api/health`.
   - The `worker` starts after `web` is healthy.
6. **Check:**
   - `https://cyon.example.ng/api/health` should return `{"ok":true,"db":true,...}`.
   - Sign up (or sign in) as `oluebube`, open **Admin**, and appoint the first province and diocese admins from each unit's **Manage** tab.

Local check of the compose file: `docker compose --env-file .env up -d --build` (publish port 3000 with an override file if you want to reach it outside Coolify).

Updates: push to the repository and press *Redeploy*. Migrations run automatically.

Sizing: a 2 vCPU / 4 GB VPS is comfortable. Postgres, Redis, web and worker together use about 1 GB at rest.

### Continue with Google

1. In [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials) create an **OAuth client ID** of type *Web application* (configure the consent screen first: app name "Catholic Youth Organisation of Nigeria", scopes `openid`, `email`, `profile`).
2. Authorised JavaScript origin: `https://cyon.example.ng`. Authorised redirect URI: `https://cyon.example.ng/api/auth/google/callback` (always `<APP_URL>/api/auth/google/callback`).
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy. The Google button appears on *Sign in*, *Join* and *My account* only when both are set.

How it behaves: an existing member is matched by Google account, or by a verified email already on their account, and signed straight in. A new person is asked to **choose a username** (4+ characters), first name, year of birth and parish before the account is created; her Google photo becomes her profile picture. Members can also connect Google later from *My account → Sign-in settings*, and Google-only members can add a password there.

### Sessions and HTTPS

The session cookie is marked `Secure` only when the request actually arrived over HTTPS (`X-Forwarded-Proto`, which Coolify/Traefik set). Earlier versions decided this from `APP_URL` alone, so opening the site over plain HTTP (an IP address, a preview URL) silently dropped the cookie: you appeared signed in for one page and were "logged out" on the next click. Force it with `COOKIE_SECURE=true|false` if your proxy does not send the header.

### Media storage

The default `STORAGE_DRIVER=local` keeps all photos and recordings on the `media` Docker volume, which the web and worker containers share. This is the simplest choice for a single VPS and is easy to back up.

To use S3-compatible object storage instead (Cloudflare R2, Backblaze B2, or a self-hosted Garage/SeaweedFS), set:

- `STORAGE_DRIVER=s3`
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION`

Media is always served through the app at `/media/...`, so the bucket can stay private.

Profile pictures (members and units) use the same storage: they are centre-cropped to 384×384 WebP with location data removed, under `uploads/avatars/users/...` and `uploads/avatars/units/<unitId>/...`. Unit pictures are uploaded from the unit's **Manage → Details and pictures** (or the home page edit panel); member pictures from **My account → Profile**.

> MinIO is not included. Its community edition is no longer published as a Docker image (removed from Docker Hub in September 2026) and no longer receives security fixes.

## Backups (manual runbook)

Back up **weekly**, and before every upgrade. Keep the **last 4 weekly copies**, with at least one copy off the VPS (your laptop, Google Drive, etc.).

On the VPS (find container names with `docker ps | grep cyon`):

```bash
cd /root/cyon-backups && STAMP=$(date +%F)
# 1. Database
docker exec <postgres-container> pg_dump -U cyon -d cyon -Fc > db-$STAMP.dump
# 2. Media (local driver): photos + rosary audio
docker run --rm -v <project>_media:/media -v "$PWD":/out alpine tar czf /out/media-$STAMP.tgz -C /media .
#    (S3 driver instead: rclone sync r2:<bucket> ./media-$STAMP)
# 3. Keep the 4 newest of each
ls -1t db-*.dump | tail -n +5 | xargs -r rm; ls -1t media-*.tgz | tail -n +5 | xargs -r rm
# 4. Copy off the server (from your computer)
#    scp root@<vps>:/root/cyon-backups/*-$STAMP.* ~/CYONBackups/
```

Then, signed in as an **env super-admin** (a username currently listed in `SUPER_ADMIN_USERNAME`), go to **Admin → Dashboard** or **Admin → Settings → Backups**, pick the date and press *Record backup*. The dashboard warns when the last recorded backup is more than 8 days old. National admins and anyone who only has the database super-admin flag (and is no longer on the env list) cannot see or record backups.

**Monthly restore test:** restore into a scratch database and check that the row counts look right.

```bash
docker exec <postgres-container> createdb -U cyon restore_test
docker exec -i <postgres-container> pg_restore -U cyon -d restore_test < db-$STAMP.dump
docker exec <postgres-container> psql -U cyon -d restore_test -c "select count(*) from units; select count(*) from users;"
docker exec <postgres-container> dropdb -U cyon restore_test
```

**Full restore after a disaster:**

1. Stop `web` and `worker`.
2. Restore the database: `pg_restore --clean --if-exists -d cyon`.
3. Restore the media: `tar xzf media-…tgz` into the `media` volume.
4. Start the services again.

## AI (Replicate)

AI is off until `REPLICATE_API_TOKEN` is set. It runs only in the worker. Every output is a **draft** that a person approves.

| Feature | Default model (change in *Admin → Settings*) |
| --- | --- |
| Moderation flags on comments and prayer requests | `meta/meta-llama-3-8b-instruct` |
| Translation drafts for rosary texts (ig/yo/ha) | `meta/meta-llama-3-70b-instruct` |
| Photo alt text drafts | `yorickvp/llava-13b` |
| Text-to-speech fallback audio | *empty*: set a TTS model per language in Admin → Settings → AI models |

How AI use is controlled:

- **Spending:** estimated from prediction time and capped by `AI_MONTHLY_BUDGET_USD` (default $20). Admins get a warning at 80%, and AI pauses at 100%.
- **Repeat requests** reuse earlier results, so they are not billed twice.
- **When AI is unavailable**, posts fall back to keyword checks and human review.

## Roles and rules (summary)

- **Super-admin** (every username listed in `SUPER_ADMIN_USERNAME`, comma-separated; `SUPER_ADMIN_USERNAMES` also works; promoted on sign-up/sign-in, never demoted automatically: remove the flag in the database if you take someone off the list):
  - Appoints national and province admins.
  - Is the only one who adds provinces and dioceses.
  - Edits site settings, users and interests.
- **Env super-admin only** (checked live against that env list on every request, not the database flag): **Admin → AI** (AI usage) and **backups** (the dashboard warning, Settings → Backups, and recording a backup). National admins, and people who still have the database super-admin flag but are no longer listed, cannot see those nav items or pages.
- **Admins at each level** appoint the admins of the level directly below. If a level is empty, the admin above can fill it.
- **Deaneries, parishes and stations** cannot be created without naming their admin, and their last admin cannot be removed without a replacement.
- **Visibility:**
  - Anonymous visitors and members waiting for approval can view public pages.
  - Only **verified** members can comment, post prayer requests, suggest photos or record audio.
- **Memberships:** a member can belong to several parishes, with one primary. The parish admin approves, with escalation as described above.
- **Chaplain, Patron, Matron and elected executives** are optional at every level, and each contact field has its own visibility setting (public / members / admins). Linking one to an account sends them wellbeing alerts.

## Units, navigation and scope

- **Header line 1** has the unit filter after the site name: a round, icon-only button (sliders icon, no unit name or chevron). Search any parish, deanery, diocese or province, or drill down level by level (the chevron on a row opens the level below; the back arrow goes up). On phones it opens as a bottom sheet. A small dot on the button means a place other than the whole country, or “only this level”, is selected.
- **Scope** lives in the filter's footer: "Include levels below" (default) or "Only this level". It is kept in the URL (`?scope=this`) and in the `cyon_scope` cookie, and applies to news, events, gallery and the unit home. There are no scope toggles on the pages any more.
- **Header line 2** is one nav for everything (Home, Rosary, News, Events, Gallery, Prayers, About, Interests, plus Manage when you may manage the unit). Links keep the unit you are in; pages that are not unit pages (`/rosary`, `/interests`, `/account`) use the last unit you picked (`cyon_unit` cookie).
- **Higher admins act below.** Every admin check walks up the unit path, so a diocese admin can edit a parish's settings, gallery, events, posts and rosary voices even when the parish has its own admins. Appointing admins still follows the one-level-below rule above.

## Rosary per unit, languages and dialects

- On the rosary page, language and mystery are simple text controls (icon + name + chevron): no pill, background, border or shadow. A soft underline and a nodding chevron draw attention until a choice is made. The prayer card can be swiped left or right, or stepped with Back and Next; there is no “swipe” hint on the card.

- Each unit has its own rosary page (`/<unit path>/rosary`). It plays recordings made for that unit first, then those of the deanery, diocese and province above it, then the national (platform) voice, then the computer voice. Recordings never travel up or sideways.
- Verified members record or upload audio at **Rosary → Record** for their parish or any unit they belong to (or a unit below it). The admin of that unit or of any unit above approves it at **Admin → Rosary**, and can remove unit voices there.
- **Languages and dialects** (Admin → Rosary → Languages and dialects). A language is never added twice: the name, native name, ISO code and known aliases are compared without regard to case or accents ("Ibo" = Igbo = `ig`). If it already exists, you are asked whether you meant a dialect instead. A dialect shows as "Igbo (Umuahia)" with the tag `ig-umuahia`; its texts fall back to the language's, then English, and its recordings beat the language's.

## Interests and pictures

Interest cards and pages use a picture. The order is: a picture uploaded by an admin (Admin → Interests, or the interest's page) → a file in `public/interests/` → `public/interests/placeholder.webp`.

To use your own pictures without uploading, drop files named after the interest's slug into `public/interests/`:

| Interest | File |
| --- | --- |
| Faith | `public/interests/faith.webp` |
| Tech | `public/interests/tech.webp` |
| Wellbeing | `public/interests/wellbeing.webp` |
| Leadership | `public/interests/leadership.webp` |
| Fallback for any other interest | `public/interests/placeholder.webp` |

The four starting pictures (Faith, Tech, Wellbeing, Leadership) are already in place as 1200×800 `.webp` files, plus an 800-pixel-wide `-800.webp` for smaller screens. `.jpg`, `.jpeg` and `.png` also work under the same name (e.g. `faith.jpg`) and take priority over a `.webp` with the same stem. Restart the app after adding files (the lookup is cached in production). `node scripts/interest-placeholders.mjs` only rewrites `placeholder.webp` unless you pass a slug, so it will not overwrite these photos by accident. Landscape 1200×800 (3:2) works best. New interests use `<slug>.webp`, and the slug is shown in the admin list.

## Rich text

Every long text box (page content, news posts, event details, interest descriptions, about pages) is a rich text editor with undo/redo, bold, italic, strike, headings, lists, quotes and links. Pasting Markdown turns it into formatting. Content is stored as sanitised HTML; older Markdown content still displays correctly and becomes HTML the next time it is saved. Comments and prayer requests stay plain text.

## Demo content (optional seed)

Realistic sample content for the **national page**, **Owerri Ecclesiastical Province** and the **Diocese of Umuahia**, plus a sample deanery and two parishes in Umuahia (Umuahia Urban Deanery, Mater Dei Cathedral Parish, St. Theresa's Parish). All people, parishes and events are invented. It adds rich-text news, upcoming and past events with venues (dates are relative to the day you load it), photo albums, prayer requests, comments, chaplain/matron contacts, unit pictures and covers, about text, and an Igbo (Umuahia) rosary dialect. No audio is seeded.

**Load or remove from the site:** sign in as an env super-admin (a username in `SUPER_ADMIN_USERNAME`) and open **Admin → Demo content**. It shows whether the demo is loaded, with counts, and has *Load* and *Remove* (Remove asks for confirmation). Other admins, including national admins, do not see the tab and get a 404 on the page; the server actions check the live env list again on every call.

**From the command line** (needs `DATABASE_URL`, and the same `MEDIA_DIR`/S3 settings as the app):

```bash
npm run seed:demo          # load (safe to run again: nothing is duplicated)
npm run seed:demo:remove   # remove exactly what it created
```

How it works: every row, file and edit the seed makes is recorded in the `seed_items` table. *Load* skips what is already recorded. *Remove* deletes the seed accounts, the units the seed created, its content, photos and uploaded files, and puts back anything it only filled in on an existing unit (the national about/history/patron placeholder text, and a blank tagline, picture or cover). Things your own admins did to existing units after loading are left alone, and a unit the seed created is kept if other units or members have since joined it (Remove says so). Posts, albums, photos, events, comments and prayers that a *seed account* created are removed along with it.

Accounts (password for all: `P@ssw0rd`; sign in with the username or the email `<username>-seed@cyon.example.ng`). Boys and girls, adults and children, so the visibility rule shows up: `nneka.i` (born 2014) and `kamsi.e` (2015) are under 13 and appear as "CYON member" to others.

| Username | Role and unit |
|---|---|
| `natadmin` | admin, national |
| `owerriadmin` | admin, Owerri Ecclesiastical Province |
| `umuahiaadmin` | admin, Diocese of Umuahia |
| `urbanadmin` | admin, Umuahia Urban Deanery (sample) |
| `materdeiadmin` | admin, Mater Dei Cathedral Parish (sample) |
| `theresaadmin` | admin, St. Theresa's Parish (sample) |
| `adaeze.k`, `chinelo.u`, `ebere.o`, `nneka.i`, `somto.e` | members of Mater Dei Cathedral Parish (`somto.e` runs the football group, `ebere.o` moderates it) |
| `ihuoma.a`, `oluchi.n`, `kamsi.e`, `ugochi.m`, `chidi.a` | members of St. Theresa's Parish (`chidi.a` runs the Bible study group) |

The CYON demo also adds: leadership (chaplain, patron, matron and executives) for the national unit, Umuahia diocese and Mater Dei; profile bios, genders and optional fields with mixed privacy; five custom groups (public *Owerri Province Choir* and *Mater Dei Youth Football*, private *Umuahia Youth Camp 2026* and *Evening Bible Study* with pending requests, invite-only *National Executives* with an invitation); group feed posts, comments and events; and four open moderation cases (a minor's held post, a post with three reports, an AI flag and a minor's pending bio).

Seed accounts are normal verified accounts and are never super-admins: loading stops if any seed username is on the `SUPER_ADMIN_USERNAME` list, or if an unrelated account already uses a seed username or email. They have a well-known password, so **do not load the demo on a public production site** (or remove it before launch).

Photos (37, from Wikimedia Commons under CC0, public domain, CC BY and CC BY-SA licences) live in `public/seed/` so the seed works offline; attributions are in `public/seed/CREDITS.md` and are not shown in the site footer.

Tests: `tests/round5.test.ts` (seed data, usernames, relative dates).

## Email and password reset

All email goes through SMTP with nodemailer. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (and optionally `MAIL_REPLY_TO`) on **both** the app and the worker. Without `SMTP_HOST` nothing fails: each email is printed in the worker log and saved as `.html`/`.txt` under `MAIL_OUTBOX_DIR` (default `.mail-outbox/`). An env super-admin can send a test from **Admin → Settings → Email**, which also lists the latest messages and their status.

How sending works: every message is first written to the `email_outbox` table, then the worker's `email.send` job delivers it (3 attempts with exponential backoff; if Redis is down it is sent in-process). Delivered rows are pruned after 30 days.

| Email | When |
|---|---|
| Welcome | A new account with an email is created (password or Google sign-up). Uses the CYON crest hero image. |
| Reset link | Someone asks for a reset by email and an account has that email. |
| Password changed | After any reset or password change, if the account has an email. Always sent. |
| News / Announcement | A post is published (new, or a draft becomes published) in a unit. |
| New event | A future event is created. |
| Event reminder | About a day before an event (hourly job, events 20–28 h away). |
| New photos | Photos are published in an album (sent `ALBUM_EMAIL_DELAY_SEC` after the first one, once per album). |
| Rosary voice | A human rosary recording is approved (at most one per unit and language per day). |
| Daily digest | 18:00 WAT, everything a member chose to receive as a digest. |
| Test | Admin → Settings → Email. |

**Who gets activity emails:** approved members with an email whose parish (or other unit) is the posting unit or anywhere below it. A national post reaches everyone; a diocese post reaches that diocese's deaneries and parishes. The author is skipped, as are suspended accounts. Each member chooses **Instant / Daily digest / Off** per type under **My account → Email updates** (defaults: news, announcements, events and reminders instant; photos and rosary voices in the digest), or turns all activity email off. Every activity email has an unsubscribe link and `List-Unsubscribe` headers (one-click, RFC 8058); security emails are always sent.

**Seed safety:** accounts ending `-seed@cyon.example.ng` never receive email (set `ALLOW_SEED_EMAILS=1` to allow), and content created by the demo seed loader never triggers activity emails.

**Forgot password** (`/forgot-password`, linked from the sign-in page):
- *Email*: always answers “If an account uses that email, we've sent a link”. The link is single-use, stored only as a SHA-256 hash in `password_resets`, and expires after `PASSWORD_RESET_MINUTES` (30–60, default 45). Limits: 3 requests per address and 10 per network per hour (extra requests get the same answer but no email).
- *Phone*: phone number, then year of birth. If both match, a 10-minute token is kept in an httpOnly cookie and they choose a new password. 5 wrong tries per phone number (or 10 per network) in an hour pauses phone reset for that hour. Every attempt is recorded in `auth_attempts`.
- Setting the new password signs the account out everywhere, signs them in on this device, writes an audit entry and emails a “password changed” notice if there is an email. Google-only accounts can use either route to add a password.
- Note: a phone number plus year of birth is weak proof of identity (both may be known to friends or family). The rate limits and the notice email reduce the risk; if that is not acceptable for your community, remove the Phone tab in `src/components/auth/ForgotPassword.tsx` and let parish admins help instead.

**Testing email locally:** `node scripts/smtp-catcher.mjs` starts a catcher (SMTP on 1025, JSON at http://localhost:1080/messages). Start the app and worker with `SMTP_HOST=127.0.0.1 SMTP_PORT=1025`, then send a test email from Admin → Settings. `npx tsx scripts/render-emails.tsx <dir>` writes every template to HTML for previewing.

Email images live in `public/email/` (PNG/JPG, because many mail apps can't show SVG or WebP; rebuild with `npx tsx scripts/email-assets.tsx`). Uploaded photos are served to mail apps as JPEG via `/media/<key>?fmt=jpg`. Templates are in `src/lib/mail/templates.ts`.

## Groups and chat

**Groups** (`/groups`; a chat icon on the first header line, next to Bible and Search, with an unread badge):
- **Unit groups:** every unit has one, created automatically (migration `0005` backfills existing units; new units get theirs when they are created). Members are never stored: anyone approved in the unit *or any unit below it*, plus the admins of those units, is in the group, so joining or leaving a unit adds or removes them straight away. The unit's admins (and admins above) run it.
- **Custom groups** (choir, football, Bible study, executives, youth camp…): created by any verified member in one of their units, or by an admin of the unit or above (`/groups/new`); public, private or invite-only, optionally marked official by a unit admin. The creator becomes a group admin. Group admins add members by username, make or remove other admins, approve or decline join requests, edit details, and archive the group (read-only). Unit admins above can always manage it and can delete it.
- **Discover:** verified members can browse and search every group (name, unit, member count, description; the messages stay private). Search uses `ILIKE` plus `pg_trgm` similarity, so partial names and small typos match. Custom groups have **Ask to join** with an optional note; the group's admins get a notification, and they are notified when they approve or decline. Unit groups point to the unit to join instead.

**Chat** (`/groups/<id>/chat`; `/groups/<id>` is the group home with Feed, Events and Members tabs):
- Rich text with the TipTap editor (bold, italics, strike, lists, quotes, code, links). Enter sends on a computer, Shift+Enter (or Enter on phones) adds a line. Stored HTML is sanitised again on the server (no images, scripts or headings in messages).
- **Attachments:** photos (JPEG/PNG/WebP/GIF, re-encoded to WebP with a thumbnail, EXIF stripped), PDF (first-page preview with `pdftoppm` from poppler-utils, which the Dockerfile now installs; otherwise an icon), Word `.docx`, Excel `.xlsx` and `.csv`. Types are checked from the file's bytes, not its name. Up to 6 files per message, `CHAT_MAX_FILE_MB` each (default 15). Files go through the normal storage (disk or S3) under `groups/<groupId>/` and are served by `/media/…` only to people who can read the group (private, no-store; Office/CSV files download as attachments). Drag and drop and paste work too.
- **Link previews** are fetched by the worker (`chat.linkPreview`), never by the browser: http/https on ports 80/443 only, no credentials, every DNS answer must be a public address (loopback, private, link-local, CGNAT, benchmark, multicast, ULA and IPv4-mapped private addresses are refused), the connection is pinned to the checked address (no DNS rebinding), redirects are followed by hand (max 3, each re-checked), 5 s timeout, 512 KB cap, HTML only. The preview image is fetched the same way and stored as a small WebP. Results are cached in `link_previews` (a week; failures a day). Note: on networks whose DNS returns fake private addresses (some sandboxes and proxies) previews are simply not shown.
- **Replies** (with a quote you can tap to jump to), **reactions** (🙏 ❤️ 👍 😂 🎉 😮), **delete** (authors; group admins for any message), **copy**.
- **Pins:** group admins can pin up to **3** messages; they show in a bar at the top that cycles through them.
- **Announcements:** only group admins (the megaphone button). They are highlighted in gold, every member gets an in-app notification, and members are emailed by their new **Group announcements** preference (Instant / Daily digest / Off, under My account → Email updates; default Instant). Same rules as other activity email: one-click unsubscribe, the author and suspended accounts are skipped, seed accounts never get email, and announcements created by the demo seed never send anything.
- **Unread counts** per group (in My groups and the tab badge), cleared when they open the chat. The chat polls every 4 seconds while the tab is visible (paused in the background), so it works behind any proxy without websockets.
- Rate limit: 30 messages a minute per person. State-changing API calls check the request's Origin.

API (used by the chat screen): `GET/POST /api/groups/<id>/messages` (`?since=` for polling, `?before=` for older pages; POST is multipart), `PATCH/DELETE /api/groups/<id>/messages/<messageId>` (react, pin, unpin, edit, delete), `POST /api/groups/<id>/read`, `GET /api/groups/unread`.

**Demo content:** the seed now also creates three custom groups (National Executives, Owerri Province Choir, Umuahia Youth Camp 2026 with a pending join request) and conversations in those and in the National, Owerri Province and Umuahia Diocese groups: replies, reactions, pinned announcements, photos, a PDF programme and a CSV. Everything is tracked and removed by **Remove demo content**; nothing is emailed.

## Bible, daily readings and search (round 8)

**Bible** (`/bible`; a book icon on the first header line, next to Groups and Search, active on `/bible` and `/readings`):
- All **73 books**: 46 Old Testament (including the deuterocanonical Tobit, Judith, 1–2 Maccabees, Wisdom, Sirach and Baruch, plus the Greek additions to **Esther** (10:4–16:24) and **Daniel** (3:24–90, 13, 14)) and 27 New Testament. Text: Douay-Rheims, Challoner revision (public domain). See `CREDITS.md`.
- **Modern Catholic names and numbering** (NABRE style: Psalm 23 = "The Lord ruleth me", Sirach, 1 Chronicles…). Douay names work as aliases everywhere: `/bible/tobias/3` redirects to `/bible/tobit/3`, and "Ecclesiasticus 2", "4 Kings 5", "Apocalypse 21", "Ps 22 (Douay)" etc. parse in search. The Douay psalm number is shown on psalm pages.
- **Reader** `/bible/<book>/<chapter>`: tap verse numbers to select one verse or a range, then **Copy** (text + reference + link), **Share** (the phone's share sheet, or copies the link) or **Bookmark** (signed in). Links like `?v=16-17` highlight and scroll to verses. **Bookmarks** at `/bible/bookmarks`.
- Data: `data/bible/dra.json.gz` (built by `npm run bible:build`), loaded into `bible_translations` / `bible_books` / `bible_verses` by `npm run db:seed` (or `npm run content:import`). Import is idempotent (by checksum); a new translation can sit beside it (`translation` column).

**Daily readings** (`/readings`, `/readings/YYYY-MM-DD`, a card on `/bible`):
- The **liturgical calendar is calculated** (seasons, Sundays, solemnities, feasts, memorials, transfers, cycles A/B/C and I/II). `LITURGY_CALENDAR=nigeria` (default: Epiphany, Ascension and Corpus Christi on Sundays; Bl. Tansi on 20 January) or `general`.
- For each day: the first reading, the psalm, the second reading (Sundays and solemnities) and the gospel, with **exact verse ranges** and the **full Douay-Rheims text inline** in missalette form (incipit, flowing paragraphs, "The word of the Lord.", Gospel dialogue); alternatives (e.g. "or" readings, the Easter Vigil) fold out. Notes explain where the Douay differs (Tobit, Sirach, the Greek parts of Esther, partial verses such as "16b").
- The **responsorial psalm** shows a bold **R.** refrain (the Douay-Rheims of the customary response verse, or a verse of that psalm when the customary one is not known) after each stanza, and a **Gospel acclamation** (Alleluia, or the Lenten acclamation in Lent and most of the Triduum). These are not official lectionary wording.
- A small optional **Compare with USCCB** link (opens bible.usccb.org; no USCCB text is copied).
- Citations: `data/lectionary/olm.json` (built by `npm run lectionary:build` from the ambo calendars, the Liturgical Calendar API files, and `data/lectionary/source/acclamations.json`). **Complete for 2026 and 2027.** Other years use the citations by celebration, which cover most days but not Year C Sundays and some weekday memorials; such days say so and offer the compare link. Drop a newer `united-states-YYYY.json` from ambo into `data/lectionary/source/` and rebuild to extend.
- **Licensed lectionary later:** put licensed reading HTML in `lectionary_texts` (per day + reading); it replaces the Douay-Rheims text for that reading automatically, with its own attribution.
- A calendar popover and previous / today / next icons sit above the readings. The site footer has **RSS** and **Sitemap** (`/sitemap.xml`).

**Search** (`/search`, the magnifier in the header):
- Postgres full-text search (`websearch_to_tsquery`, so "quoted phrases", `or` and `-word` work) over news, events, pages, places, interests, albums, groups, prayer requests, group messages, drafts, people and the Bible, plus trigram matching on names and titles.
- **Typo tolerance:** words are checked against a word list built only from public text (`search_terms`, refreshed by the worker nightly at 03:30 and after imports), so a suggestion can never reveal a private word. With no results the corrected query is used automatically ("Showing results for *merciful*"); with a few results a "Did you mean" link is offered only if it finds more.
- **Permissions:** everyone sees public content; prayer requests need sign-in unless the prayer wall is public; group messages only in groups they belong to; drafts only where she can edit; people only for admins, within their units.
- Bible references ("John 3:16", "1 Cor 13:4-7", "Tobias 12") show a **Go to passage** card.
- **Optional AI answer:** when AI is set up (`REPLICATE_API_TOKEN`, AI enabled in Admin → Settings) signed-in members can press **Ask AI** for a short answer written only from the results they can already see, with links. Model: Admin → Settings → "Search answers" (default `meta/meta-llama-3-70b-instruct`). Limit: 10 per 5 minutes.

**Chat (round 7 gaps fixed):** an **Edit** item in the message menu for your own messages (the composer switches to "Editing your message"; Enter or ✓ saves, Esc cancels; the message shows "edited"); the browser now refuses files over `CHAT_MAX_FILE_MB` before uploading (the attach button shows the limit), matching the server.

Tests: `tests/round8.test.ts` (73 books and aliases, Greek additions, versification anchors, reference parser, calendar against ambo for 2026–27, every 2026–27 day has full text, search permissions and suggestions), `tests/round10.test.ts` (missalette incipits, psalm stanzas, responses and acclamations) andg. `CHAT_MAX_FILE_MB=8` and run the script with the same value).mjs`.

## Project layout

```
src/app/[[...path]]   unit pages (catch-all resolver for the hierarchy)
src/app/admin         admin console (approvals, moderation, rosary, AI, settings, users, audit)
src/app/actions       server actions (all permission checks happen here)
src/lib               permissions, approval routing, moderation, storage, AI, rosary logic
src/worker            BullMQ worker and jobs
src/seed              units.json (provinces/dioceses), rosary texts, seed scripts, demo-data.ts (demo content)
public/seed           demo photos (WebP) and CREDITS.md
src/app/groups        groups list, chat, group info, new group (src/components/groups for the chat UI)
src/app/api/groups    chat API (messages, reactions, pins, read state)
src/app/bible, src/app/readings, src/app/search   Bible reader, daily readings, site search
src/lib/bible, src/lib/liturgy, src/lib/search*.ts   references, calendar, readings, search
data/bible, data/lectionary   bundled Bible text and lectionary citations (+ sources and licences)
tests                 vitest unit + integration tests
```

## Starting from CYON base

This project was copied from CYON app (without `node_modules`/`.next`) and changed in place: see `NOTES-build.md` for the decisions and the change list. Migration `0007_cyon.sql` adds the CYON schema (profiles and per-field privacy, profile visibility, group visibility/roles/feed/events, moderation cases and sanctions, patron and executive leaders). `npm run db:migrate && npm run db:seed` also renames an existing national unit from CYON name.
