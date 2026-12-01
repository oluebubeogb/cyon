import {
  pgTable, pgEnum, uuid, text, integer, boolean, timestamp, jsonb, numeric, uniqueIndex, index, primaryKey, date, smallint,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const unitLevel = pgEnum("unit_level", ["national", "province", "diocese", "deanery", "parish", "station"]);
export const userStatus = pgEnum("user_status", ["pending", "verified", "suspended"]);
export const membershipStatus = pgEnum("membership_status", ["pending", "approved", "rejected"]);
export const contentStatus = pgEnum("content_status", ["checking", "visible", "held", "removed"]);
export const photoStatus = pgEnum("photo_status", ["processing", "pending", "published", "rejected"]);
export const audioStatus = pgEnum("audio_status", ["processing", "pending", "approved", "rejected"]);
export const carerRole = pgEnum("carer_role", ["chaplain", "matron", "patron", "executive"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const units = pgTable("units", {
  id: id(),
  level: unitLevel("level").notNull(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  slug: text("slug").notNull(),
  parentId: uuid("parent_id"),
  /** Materialised path of ids: "/<root>/<province>/<self>/" */
  path: text("path").notNull(),
  depth: integer("depth").notNull().default(0),
  patron: text("patron"),
  tagline: text("tagline"),
  cathedral: text("cathedral"),
  coverImage: text("cover_image"),
  /** Round profile picture shown in lists and avatars (falls back to a level icon). */
  avatarImage: text("avatar_image"),
  status: text("status").notNull().default("active"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdBy: uuid("created_by"),
  createdAt: created(),
}, (t) => [
  uniqueIndex("units_parent_slug").on(t.parentId, t.slug),
  index("units_path").on(t.path),
]);

export const slugRedirects = pgTable("slug_redirects", {
  id: id(),
  fromPath: text("from_path").notNull().unique(),
  unitId: uuid("unit_id").notNull(),
  createdAt: created(),
});

export const users = pgTable("users", {
  id: id(),
  username: text("username").notNull().unique(),
  /** Null for accounts that only sign in with Google. */
  passwordHash: text("password_hash"),
  displayName: text("display_name").notNull(),
  birthYear: integer("birth_year"),
  /** Stored lower-cased; unique when set. */
  email: text("email").unique(),
  /** Stored normalised (+234...); unique when set. */
  phone: text("phone").unique(),
  googleId: text("google_id").unique(),
  avatarImage: text("avatar_image"),
  status: userStatus("status").notNull().default("pending"),
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  /** Optional: "male" | "female" | null (not said). CYON is for both. */
  gender: text("gender"),
  bio: text("bio").notNull().default(""),
  /** Optional profile fields, each with its own privacy (see src/lib/profile.ts). */
  profileFields: jsonb("profile_fields").$type<ProfileFields>().notNull().default({}),
  /** Changes waiting for a moderator (members under 18, or flagged text). */
  pendingBio: text("pending_bio"),
  pendingAvatar: text("pending_avatar"),
  /** Set by a moderator: the profile shows only the neutral label until cleared. */
  profileHidden: boolean("profile_hidden").notNull().default(false),
  warningCount: integer("warning_count").notNull().default(0),
  suspendedUntil: timestamp("suspended_until", { withTimezone: true }),
  createdAt: created(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
});

export type FieldVisibility = "public" | "members" | "private";
export type ProfileFields = Partial<Record<"location" | "occupation" | "school" | "interests" | "phone" | "email" | "gender" | "website", { value: string; vis: FieldVisibility }>>;

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
});

export const memberships = pgTable("memberships", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  isPrimary: boolean("is_primary").notNull().default(false),
  status: membershipStatus("status").notNull().default("pending"),
  /** When the parish isn't listed yet they type its name; request sits with the diocese. */
  requestedParishName: text("requested_parish_name"),
  note: text("note"),
  approverUnitId: uuid("approver_unit_id"),
  escalatedAt: timestamp("escalated_at", { withTimezone: true }),
  approvedBy: uuid("approved_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [uniqueIndex("memberships_user_unit").on(t.userId, t.unitId)]);

export const unitAdmins = pgTable("unit_admins", {
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  appointedBy: uuid("appointed_by"),
  appointedAt: created(),
}, (t) => [primaryKey({ columns: [t.unitId, t.userId] })]);

export type Visibility = "public" | "members" | "admins";
export const carers = pgTable("carers", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  role: carerRole("role").notNull(),
  title: text("title"),
  name: text("name").notNull(),
  photo: text("photo"),
  phone: text("phone"),
  email: text("email"),
  note: text("note"),
  visibility: jsonb("visibility").$type<{ phone: Visibility; email: Visibility; note: Visibility }>()
    .notNull().default({ phone: "members", email: "members", note: "public" }),
  linkedUserId: uuid("linked_user_id"),
  /** Order within the unit's leadership list (executives: president first...). */
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: created(),
});

export const pages = pgTable("pages", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // about | history | patron
  locale: text("locale").notNull().default("en"),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  image: text("image"),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("pages_unit_kind_locale").on(t.unitId, t.kind, t.locale)]);

export const interests = pgTable("interests", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  icon: text("icon"),
  coverImage: text("cover_image"),
  enabled: boolean("enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: created(),
});

export const interestResources = pgTable("interest_resources", {
  id: id(),
  interestId: uuid("interest_id").notNull().references(() => interests.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url"),
  description: text("description"),
  createdBy: uuid("created_by"),
  createdAt: created(),
});

export const posts = pgTable("posts", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  authorId: uuid("author_id"),
  kind: text("kind").notNull().default("news"), // news | announcement
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  coverImage: text("cover_image"),
  cascadeDown: boolean("cascade_down").notNull().default(false),
  interestId: uuid("interest_id"),
  status: text("status").notNull().default("published"), // published | draft | hidden | removed
  reportCount: integer("report_count").notNull().default(0),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("posts_unit").on(t.unitId, t.publishedAt)]);

export const events = pgTable("events", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  venue: text("venue"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  allDay: boolean("all_day").notNull().default(false),
  isFeast: boolean("is_feast").notNull().default(false),
  cascadeDown: boolean("cascade_down").notNull().default(false),
  interestId: uuid("interest_id"),
  createdBy: uuid("created_by"),
  createdAt: created(),
}, (t) => [index("events_unit").on(t.unitId, t.startsAt)]);

export const albums = pgTable("albums", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  eventId: uuid("event_id"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  coverPhotoId: uuid("cover_photo_id"),
  createdBy: uuid("created_by"),
  createdAt: created(),
});

export const photos = pgTable("photos", {
  id: id(),
  albumId: uuid("album_id").notNull().references(() => albums.id, { onDelete: "cascade" }),
  unitId: uuid("unit_id").notNull(),
  /** Storage key prefix; variants live at `${key}-{sm,md,lg}.webp` */
  key: text("key").notNull(),
  width: integer("width"),
  height: integer("height"),
  blurDataUrl: text("blur_data_url"),
  altText: text("alt_text").notNull().default(""),
  altTextIsAi: boolean("alt_text_is_ai").notNull().default(false),
  caption: text("caption").notNull().default(""),
  consentConfirmed: boolean("consent_confirmed").notNull().default(false),
  status: photoStatus("status").notNull().default("processing"),
  reportCount: integer("report_count").notNull().default(0),
  uploadedBy: uuid("uploaded_by"),
  reviewedBy: uuid("reviewed_by"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: created(),
}, (t) => [index("photos_album").on(t.albumId)]);

export const comments = pgTable("comments", {
  id: id(),
  targetType: text("target_type").notNull(), // post | event | album
  targetId: uuid("target_id").notNull(),
  unitId: uuid("unit_id").notNull(),
  authorId: uuid("author_id").notNull(),
  body: text("body").notNull(),
  status: contentStatus("status").notNull().default("checking"),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  reportCount: integer("report_count").notNull().default(0),
  createdAt: created(),
}, (t) => [index("comments_target").on(t.targetType, t.targetId)]);

export const prayerRequests = pgTable("prayer_requests", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull(),
  body: text("body").notNull(),
  visibility: text("visibility").notNull().default("unit"), // unit | diocese | national
  /** The unit whose page (and pages between it and unitId) can show this request. */
  scopeUnitId: uuid("scope_unit_id").notNull(),
  anonymous: boolean("anonymous").notNull().default(false),
  status: contentStatus("status").notNull().default("checking"),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  wellbeingFlag: boolean("wellbeing_flag").notNull().default(false),
  prayedCount: integer("prayed_count").notNull().default(0),
  reportCount: integer("report_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
});

export const prayedMarks = pgTable("prayed_marks", {
  requestId: uuid("request_id").notNull().references(() => prayerRequests.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.requestId, t.userId] })]);

export const reports = pgTable("reports", {
  id: id(),
  targetType: text("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  reporterId: uuid("reporter_id").notNull(),
  reason: text("reason"),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("reports_once").on(t.targetType, t.targetId, t.reporterId)]);

export const rosaryTexts = pgTable("rosary_texts", {
  id: id(),
  language: text("language").notNull(), // en | ig | yo | ha
  prayerKey: text("prayer_key").notNull(),
  title: text("title").notNull(),
  text: text("text").notNull(),
  meditation: text("meditation"),
  source: text("source"),
  isDraft: boolean("is_draft").notNull().default(true),
  version: integer("version").notNull().default(1),
  editedBy: uuid("edited_by"),
  createdAt: created(),
}, (t) => [uniqueIndex("rosary_texts_version").on(t.language, t.prayerKey, t.version)]);

/** Rosary languages and dialects. A dialect has a parent language and shows as "Igbo (Umuahia)", tag "ig-umuahia". */
export const rosaryLanguages = pgTable("rosary_languages", {
  code: text("code").primaryKey(), // BCP-47-ish tag: "ig", "ig-umuahia"
  name: text("name").notNull(), // English name; for a dialect just the dialect part ("Umuahia")
  nativeName: text("native_name"),
  parentCode: text("parent_code"),
  /** Other names and ISO codes that mean the same language (lower-case), used to block duplicates. */
  aliases: jsonb("aliases").$type<string[]>().notNull().default([]),
  enabled: boolean("enabled").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdBy: uuid("created_by"),
  createdAt: created(),
});

export const rosaryAudio = pgTable("rosary_audio", {
  id: id(),
  language: text("language").notNull(),
  /** Unit the recording belongs to (null = platform default, used everywhere as the last fallback). */
  unitId: uuid("unit_id").references(() => units.id, { onDelete: "cascade" }),
  prayerKey: text("prayer_key").notNull(),
  voiceUserId: uuid("voice_user_id"),
  voiceCredit: text("voice_credit"),
  key: text("key").notNull(), // storage key prefix; `${key}.m4a` and `${key}.ogg`
  durationSec: numeric("duration_sec"),
  source: text("source").notNull().default("human"), // human | tts
  status: audioStatus("status").notNull().default("processing"),
  reviewedBy: uuid("reviewed_by"),
  createdAt: created(),
}, (t) => [index("rosary_audio_lookup").on(t.language, t.prayerKey, t.status)]);

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: id(),
  actorId: uuid("actor_id"),
  unitId: uuid("unit_id"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  createdAt: created(),
}, (t) => [index("audit_created").on(t.createdAt)]);

export const aiJobs = pgTable("ai_jobs", {
  id: id(),
  kind: text("kind").notNull(), // tts | translate | alt_text | moderation
  model: text("model"),
  inputRef: text("input_ref"),
  inputHash: text("input_hash"),
  input: jsonb("input"),
  output: jsonb("output"),
  costUsd: numeric("cost_usd").notNull().default("0"),
  status: text("status").notNull().default("queued"), // queued | running | done | failed | skipped
  error: text("error"),
  requestedBy: uuid("requested_by"),
  createdAt: created(),
}, (t) => [index("ai_jobs_hash").on(t.kind, t.inputHash)]);

export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  link: text("link"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("notifications_user").on(t.userId, t.createdAt)]);

/**
 * Everything the optional demo seed created, one row per item, so "Remove demo content" deletes exactly
 * that and nothing else. `key` is stable (re-running Load skips keys already present); `ref` is the id,
 * storage key or code of the thing that was created; `meta` holds previous values to restore.
 */
export const seedItems = pgTable("seed_items", {
  id: id(),
  batch: text("batch").notNull().default("demo"),
  key: text("key").notNull().unique(),
  kind: text("kind").notNull(),
  ref: text("ref").notNull(),
  meta: jsonb("meta"),
  createdAt: created(),
}, (t) => [index("seed_items_kind").on(t.kind)]);

/** Password reset tokens (email link or phone + birth-year check). Only a SHA-256 of the token is stored. */
export const passwordResets = pgTable("password_resets", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  method: text("method").notNull(), // email | phone
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  ip: text("ip"),
  createdAt: created(),
}, (t) => [index("password_resets_user").on(t.userId)]);

/** Every password-reset attempt (for rate limits, lockouts and the audit trail). */
export const authAttempts = pgTable("auth_attempts", {
  id: id(),
  kind: text("kind").notNull(), // reset-email | reset-phone | reset-submit
  subject: text("subject").notNull(), // normalised email or phone (or "-")
  ip: text("ip").notNull(),
  userId: uuid("user_id"),
  ok: boolean("ok").notNull().default(false),
  createdAt: created(),
}, (t) => [index("auth_attempts_subject").on(t.kind, t.subject, t.createdAt), index("auth_attempts_ip").on(t.kind, t.ip, t.createdAt)]);

export type EmailMode = "instant" | "digest" | "off";
/** Per-member email choices. No row = defaults. */
export const emailPrefs = pgTable("email_prefs", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  news: text("news").$type<EmailMode>().notNull().default("instant"),
  announcements: text("announcements").$type<EmailMode>().notNull().default("instant"),
  events: text("events").$type<EmailMode>().notNull().default("instant"),
  reminders: text("reminders").$type<EmailMode>().notNull().default("instant"),
  albums: text("albums").$type<EmailMode>().notNull().default("digest"),
  rosary: text("rosary").$type<EmailMode>().notNull().default("digest"),
  /** Announcements posted by group admins in the member's groups. */
  groupAnnouncements: text("group_announcements").$type<EmailMode>().notNull().default("instant"),
  allOff: boolean("all_off").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Every email the site sends (or logs when SMTP is not set up): the queue and the history. */
export const emailOutbox = pgTable("email_outbox", {
  id: id(),
  userId: uuid("user_id"),
  to: text("to").notNull(),
  kind: text("kind").notNull(), // welcome | reset | password-changed | news | announcement | event | reminder | album | rosary | digest | test
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  headers: jsonb("headers").$type<Record<string, string>>().notNull().default({}),
  status: text("status").notNull().default("queued"), // queued | sent | logged | failed | skipped
  error: text("error"),
  attempts: integer("attempts").notNull().default(0),
  messageId: text("message_id"),
  createdAt: created(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
}, (t) => [index("email_outbox_created").on(t.createdAt), index("email_outbox_user").on(t.userId, t.kind)]);

/** Activity waiting for a member's daily digest. */
export const activityDigest = pgTable("activity_digest", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  unitId: uuid("unit_id"),
  targetId: text("target_id").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  url: text("url").notNull(),
  imageUrl: text("image_url"),
  unitName: text("unit_name"),
  createdAt: created(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
}, (t) => [index("activity_digest_user").on(t.userId, t.sentAt)]);

/** One row per piece of content already announced by email (so nothing is announced twice). */
export const activitySent = pgTable("activity_sent", {
  kind: text("kind").notNull(),
  targetId: text("target_id").notNull(),
  recipients: integer("recipients").notNull().default(0),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.kind, t.targetId] })]);

export type Unit = typeof units.$inferSelect;
export type User = typeof users.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type Event = typeof events.$inferSelect;
export type Carer = typeof carers.$inferSelect;
export type RosaryLanguage = typeof rosaryLanguages.$inferSelect;

// ---------------- Round 7: groups and group chat ----------------
/**
 * Every unit has one "unit" group (members = approved members of that unit or any unit below it,
 * worked out live so joining or leaving a unit is reflected at once). Admins can add "custom" groups
 * scoped to a unit (choir, executives, youth camp...) with their own members and group admins.
 */
export const groups = pgTable("groups", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("custom"), // unit | custom
  /** public: anyone signed in can read and join; private: read after approval; invite: by invitation only. */
  visibility: text("visibility").notNull().default("public"),
  category: text("category").notNull().default("interest"), // interest | choir | committee | ministry | other
  /** Created by a unit admin as the unit's official group. */
  official: boolean("official").notNull().default(false),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  avatarImage: text("avatar_image"),
  createdBy: uuid("created_by"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("groups_unit").on(t.unitId), uniqueIndex("groups_one_unit_group").on(t.unitId).where(sql`kind = 'unit'`)]);

/** Members of custom groups (and extra group admins / requests). Unit groups don't need rows. */
export const groupMembers = pgTable("group_members", {
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("member"), // member | moderator | admin
  status: text("status").notNull().default("active"), // active | pending | invited | declined | removed
  note: text("note"),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.groupId, t.userId] }), index("group_members_user").on(t.userId, t.status)]);

export const groupMessages = pgTable("group_messages", {
  id: id(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind").notNull().default("message"), // message | announcement
  body: text("body").notNull().default(""), // sanitised HTML
  replyToId: uuid("reply_to_id"),
  linkPreview: jsonb("link_preview").$type<LinkPreview | null>(),
  pinnedAt: timestamp("pinned_at", { withTimezone: true }),
  pinnedBy: uuid("pinned_by"),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: created(),
  /** Bumped on any change (edit, reaction, pin, preview) so polling clients pick it up. */
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("group_messages_group").on(t.groupId, t.createdAt), index("group_messages_updated").on(t.groupId, t.updatedAt)]);

export type LinkPreview = { url: string; title: string; description?: string; image?: string | null; siteName?: string };

export const groupAttachments = pgTable("group_attachments", {
  id: id(),
  messageId: uuid("message_id").notNull().references(() => groupMessages.id, { onDelete: "cascade" }),
  groupId: uuid("group_id").notNull(),
  key: text("key").notNull(), // storage key of the file
  thumbKey: text("thumb_key"), // image thumbnail or PDF first page (webp)
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  kind: text("kind").notNull(), // image | pdf | docx | xlsx | csv
  width: integer("width"),
  height: integer("height"),
  createdAt: created(),
}, (t) => [index("group_attachments_message").on(t.messageId), index("group_attachments_key").on(t.key)]);

export const groupReactions = pgTable("group_reactions", {
  messageId: uuid("message_id").notNull().references(() => groupMessages.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  emoji: text("emoji").notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.messageId, t.userId, t.emoji] })]);

/** Where each member has read up to (for unread counts). */
export const groupReads = pgTable("group_reads", {
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  lastReadAt: timestamp("last_read_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.groupId, t.userId] })]);

/** Cache of fetched link previews (also remembers failures so we don't refetch). */
export const linkPreviews = pgTable("link_previews", {
  url: text("url").primaryKey(),
  ok: boolean("ok").notNull().default(false),
  data: jsonb("data").$type<LinkPreview | null>(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});
export type Group = typeof groups.$inferSelect;

/** The group's feed: posts with comments (comments table, target_type "group_post"). */
export const groupPosts = pgTable("group_posts", {
  id: id(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  status: contentStatus("status").notNull().default("checking"),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  reportCount: integer("report_count").notNull().default(0),
  createdAt: created(),
}, (t) => [index("group_posts_group").on(t.groupId, t.createdAt)]);

export const groupEvents = pgTable("group_events", {
  id: id(),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  venue: text("venue"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  createdBy: uuid("created_by"),
  createdAt: created(),
}, (t) => [index("group_events_group").on(t.groupId, t.startsAt)]);

/**
 * One open case per piece of content (or profile) that needs a person to decide: held items,
 * reported items and AI flags. Routed to group admins first (group content) or the unit's admins,
 * and escalated up (group -> unit -> parent unit) by hand or after 48 hours.
 */
export const moderationCases = pgTable("moderation_cases", {
  id: id(),
  targetType: text("target_type").notNull(), // profile | group_post | comment | news | photo | prayer | group_message
  targetId: uuid("target_id").notNull(),
  /** The member who wrote/uploaded it (for warn/suspend). */
  subjectUserId: uuid("subject_user_id"),
  unitId: uuid("unit_id").notNull(),
  groupId: uuid("group_id"),
  /** Who should decide: "group" (group admins/moderators) or "unit" (admins of routeUnitId or above). */
  level: text("level").notNull().default("unit"),
  routeUnitId: uuid("route_unit_id").notNull(),
  reason: text("reason").notNull(), // held | report | ai | minor | keyword | profile-change
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  reportCount: integer("report_count").notNull().default(0),
  preview: text("preview").notNull().default(""),
  status: text("status").notNull().default("open"), // open | resolved
  resolution: text("resolution"), // approve | hide | remove | warn | suspend | dismiss
  resolvedBy: uuid("resolved_by"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  escalatedAt: timestamp("escalated_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [
  uniqueIndex("moderation_cases_open").on(t.targetType, t.targetId).where(sql`status = 'open'`),
  index("moderation_cases_route").on(t.status, t.routeUnitId),
]);

/** Warnings and suspensions given to members (also in the audit log). */
export const memberSanctions = pgTable("member_sanctions", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // warn | suspend
  reason: text("reason").notNull().default(""),
  caseId: uuid("case_id"),
  unitId: uuid("unit_id"),
  groupId: uuid("group_id"),
  until: timestamp("until", { withTimezone: true }),
  byId: uuid("by_id"),
  createdAt: created(),
}, (t) => [index("member_sanctions_user").on(t.userId, t.createdAt)]);
export type GroupMessage = typeof groupMessages.$inferSelect;

/* ---------------------------------------------------------------- Bible ------------------------------------------------------------ */
/**
 * Translation-aware: every verse belongs to a translation. All translations are stored in the same
 * (modern Catholic, NABRE-style) numbering so references, bookmarks and the lectionary work across them;
 * `native` keeps a verse's own number where it differs (the Douay's Psalm 22 is our Psalm 23).
 * Full-text search uses a generated `search_tsv` column added in SQL (drizzle/0006).
 */
export const bibleTranslations = pgTable("bible_translations", {
  code: text("code").primaryKey(), // dra
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  language: text("language").notNull().default("en"),
  license: text("license").notNull(), // "Public domain" or the licence terms
  source: text("source").notNull().default(""),
  sourceUrl: text("source_url"),
  /** How references map onto this text's numbering. All stored text is in "modern" numbering. */
  versification: text("versification").notNull().default("modern"),
  isDefault: boolean("is_default").notNull().default(false),
  enabled: boolean("enabled").notNull().default(true),
  /** Hash of the imported data, so the importer knows when to refresh. */
  version: text("version").notNull().default(""),
  importedAt: timestamp("imported_at", { withTimezone: true }),
});

export const bibleBooks = pgTable("bible_books", {
  translation: text("translation").notNull().references(() => bibleTranslations.code, { onDelete: "cascade" }),
  code: text("code").notNull(), // USFM code: GEN, 1SA, PSA, SIR...
  position: smallint("position").notNull(),
  name: text("name").notNull(),
  chapters: smallint("chapters").notNull(),
  verseCounts: jsonb("verse_counts").$type<number[]>().notNull(),
}, (t) => [primaryKey({ columns: [t.translation, t.code] })]);

export const bibleVerses = pgTable("bible_verses", {
  translation: text("translation").notNull().references(() => bibleTranslations.code, { onDelete: "cascade" }),
  book: text("book").notNull(),
  chapter: smallint("chapter").notNull(),
  verse: smallint("verse").notNull(),
  /** When one source verse covers two modern verses (e.g. 13-14), the last one. */
  verseEnd: smallint("verse_end"),
  text: text("text").notNull(),
  /** The translation's own chapter:verse where it differs ("22:1" for Psalm 23:1 in the Douay). */
  native: text("native"),
}, (t) => [primaryKey({ columns: [t.translation, t.book, t.chapter, t.verse] })]);

export const bibleBookmarks = pgTable("bible_bookmarks", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  translation: text("translation").notNull().default("dra"),
  book: text("book").notNull(),
  chapter: smallint("chapter").notNull(),
  verseStart: smallint("verse_start").notNull(),
  verseEnd: smallint("verse_end").notNull(),
  note: text("note").notNull().default(""),
  createdAt: created(),
}, (t) => [uniqueIndex("bible_bookmarks_once").on(t.userId, t.book, t.chapter, t.verseStart, t.verseEnd), index("bible_bookmarks_user").on(t.userId, t.createdAt)]);

/* ------------------------------------------------------------- Lectionary ---------------------------------------------------------- */
export type LectionaryReading = {
  slot: "first" | "psalm" | "second" | "gospel" | "alleluia" | "vigil";
  /** Shown heading, e.g. "First Reading", "Responsorial Psalm", "Reading 4". */
  label: string;
  /** Citation as printed in the lectionary (NABRE numbering), e.g. "Isa 63:16b-17, 19b; 64:2-7". */
  citation: string;
  /** "or" alternatives, e.g. the shorter form of a gospel. */
  alternatives?: string[];
};

/**
 * A lectionary is a set of citations per liturgical day. The bundled one ("olm") is citations only,
 * shown with the text of a Bible translation. A licensed lectionary (e.g. the official text with its
 * psalm refrains) can be added as another source with rows in lectionary_texts; the reader prefers that
 * text when present.
 */
export const lectionarySources = pgTable("lectionary_sources", {
  code: text("code").primaryKey(), // olm
  name: text("name").notNull(),
  /** Bible translation used to show the text when the source has no text of its own. */
  translation: text("translation").notNull().default("dra"),
  license: text("license").notNull(),
  attribution: text("attribution").notNull().default(""),
  isDefault: boolean("is_default").notNull().default(false),
  version: text("version").notNull().default(""),
  importedAt: timestamp("imported_at", { withTimezone: true }),
});

export const lectionaryDays = pgTable("lectionary_days", {
  id: id(),
  source: text("source").notNull().references(() => lectionarySources.code, { onDelete: "cascade" }),
  /** Either a calendar date (exact, for the years the data covers)... */
  day: date("day"),
  /** ...or a liturgical-day key that repeats every year, e.g. "OT-05-SUN" + cycle "B", "LENT-02-TUE". */
  key: text("key"),
  cycle: text("cycle").notNull().default(""),
  /** On a date row: the calendar key it was matched to (rows are only used when today's celebration agrees). */
  celebration: text("celebration"),
  title: text("title").notNull().default(""),
  readings: jsonb("readings").$type<LectionaryReading[]>().notNull(),
}, (t) => [
  uniqueIndex("lectionary_days_by_date").on(t.source, t.day).where(sql`day is not null`),
  uniqueIndex("lectionary_days_by_key").on(t.source, t.key, t.cycle).where(sql`key is not null and day is null`),
]);

/** Licensed reading text (optional): replaces the Bible text for one reading of one day. */
export const lectionaryTexts = pgTable("lectionary_texts", {
  id: id(),
  dayId: uuid("day_id").notNull().references(() => lectionaryDays.id, { onDelete: "cascade" }),
  slot: text("slot").notNull(),
  option: smallint("option").notNull().default(0),
  /** Psalm refrain or gospel acclamation, when the licence includes it. */
  refrain: text("refrain"),
  html: text("html").notNull(),
  copyright: text("copyright").notNull().default(""),
}, (t) => [uniqueIndex("lectionary_texts_once").on(t.dayId, t.slot, t.option)]);
