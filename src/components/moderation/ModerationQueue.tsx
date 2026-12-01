import Link from "next/link";
import { db, schema } from "@/db";
import { desc, eq, inArray } from "drizzle-orm";
import type { Viewer } from "@/lib/auth";
import { casesFor, TARGET_LABEL, type TargetType, type Case } from "@/lib/modqueue";
import { ActionForm } from "@/components/ActionForm";
import { decideCaseAction } from "@/app/actions/community";
import { UserAvatar } from "@/components/ui/Avatar";
import { mediaUrl } from "@/lib/media-url";
import { timeAgo } from "@/lib/format";
import { isMinor } from "@/lib/permissions";
import { ShieldAlert, ArrowUpCircle, Check, EyeOff, Trash2, TriangleAlert, Ban, X, Flag, Users, Building2 } from "lucide-react";
import { PageHeading } from "@/components/ui/PageHeading";

const REASON: Record<string, string> = { held: "Held for review", report: "Reported", ai: "AI flag (a person decides)", minor: "Posted by a member under 18", keyword: "Keyword or contact details", "profile-change": "Profile change" };

function Flags({ flags }: { flags: string[] }) {
  if (!flags.length) return null;
  return <span className="flex flex-wrap gap-1">{flags.slice(0, 8).map((f) => <span key={f} className={f === "wellbeing" ? "chip bg-red-100 text-red-900" : "chip-warn"}>{f}</span>)}</span>;
}

async function extras(cases: Case[]) {
  const ids = (t: TargetType) => cases.filter((c) => c.targetType === t).map((c) => c.targetId);
  const subjectIds = [...new Set(cases.map((c) => c.subjectUserId).filter(Boolean) as string[])];
  const [photos, profiles, subjects, units, groups] = await Promise.all([
    ids("photo").length ? db.select({ id: schema.photos.id, key: schema.photos.key }).from(schema.photos).where(inArray(schema.photos.id, ids("photo"))) : [],
    ids("profile").length ? db.select({ id: schema.users.id, pendingAvatar: schema.users.pendingAvatar, avatarImage: schema.users.avatarImage, pendingBio: schema.users.pendingBio, bio: schema.users.bio }).from(schema.users).where(inArray(schema.users.id, ids("profile"))) : [],
    subjectIds.length ? db.select({ id: schema.users.id, displayName: schema.users.displayName, username: schema.users.username, birthYear: schema.users.birthYear, warningCount: schema.users.warningCount, avatarImage: schema.users.avatarImage }).from(schema.users).where(inArray(schema.users.id, subjectIds)) : [],
    db.select({ id: schema.units.id, name: schema.units.name }).from(schema.units).where(inArray(schema.units.id, [...new Set(cases.flatMap((c) => [c.unitId, c.routeUnitId]))].concat(["00000000-0000-0000-0000-000000000000"]))),
    db.select({ id: schema.groups.id, name: schema.groups.name }).from(schema.groups).where(inArray(schema.groups.id, [...new Set(cases.map((c) => c.groupId).filter(Boolean) as string[])].concat(["00000000-0000-0000-0000-000000000000"]))),
  ]);
  return { photos: new Map(photos.map((p) => [p.id, p])), profiles: new Map(profiles.map((p) => [p.id, p])), subjects: new Map(subjects.map((s) => [s.id, s])), units: new Map(units.map((u) => [u.id, u.name])), groups: new Map(groups.map((g) => [g.id, g.name])) };
}

/** The moderation queue: every open case this person can decide, with the actions. A human always decides. */
export async function ModerationQueue({ v }: { v: Viewer }) {
  const open = await casesFor(v);
  const recent = await casesFor(v, { status: "resolved", limit: 15 });
  const x = await extras([...open, ...recent]);
  const resolvers = recent.length ? new Map((await db.select({ id: schema.users.id, name: schema.users.displayName }).from(schema.users).where(inArray(schema.users.id, recent.map((c) => c.resolvedBy!).filter(Boolean).concat(["00000000-0000-0000-0000-000000000000"])))).map((r) => [r.id, r.name])) : new Map();
  const sanctions = await db.select({ s: schema.memberSanctions, name: schema.users.displayName }).from(schema.memberSanctions).innerJoin(schema.users, eq(schema.users.id, schema.memberSanctions.userId)).orderBy(desc(schema.memberSanctions.createdAt)).limit(v.isSuperAdmin ? 10 : 0);
  return (
    <div className="space-y-8" data-testid="moderation-queue">
      <div>
        <PageHeading icon={<ShieldAlert />}>Moderation</PageHeading>
        <p className="mt-1 text-sm muted">Held, reported and flagged items you can decide. Group content goes to the group&apos;s admins and moderators first, then to unit admins; anything left for 48 hours moves up a level. Posts by members under 18 are always reviewed first. AI only flags; a person always decides. Every decision is recorded in the <Link href="/admin/audit">audit log</Link>.</p>
      </div>
      <section aria-labelledby="open-h">
        <h2 id="open-h" className="font-serif text-xl font-semibold">Waiting for a decision ({open.length})</h2>
        <ul className="mt-3 space-y-3">
          {open.map((c) => {
            const subj = c.subjectUserId ? x.subjects.get(c.subjectUserId) : undefined;
            const photo = c.targetType === "photo" ? x.photos.get(c.targetId) : undefined;
            const prof = c.targetType === "profile" ? x.profiles.get(c.targetId) : undefined;
            const wellbeing = c.flags.includes("wellbeing");
            return (
              <li key={c.id} className={`card p-4 ${wellbeing ? "border-red-300" : ""}`} data-testid="mod-case">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="chip">{TARGET_LABEL[c.targetType as TargetType] ?? c.targetType}</span>
                  <span className="font-semibold">{REASON[c.reason] ?? c.reason}</span>
                  {c.reportCount > 0 && <span className="chip-warn"><Flag className="h-3.5 w-3.5" aria-hidden="true" />{c.reportCount} report{c.reportCount === 1 ? "" : "s"}</span>}
                  {c.escalatedAt && <span className="chip-gold"><ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />Escalated {timeAgo(c.escalatedAt)}</span>}
                  <span className="muted">· {timeAgo(c.createdAt)}</span>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs muted">
                  {c.groupId && <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{x.groups.get(c.groupId) ?? "Group"}</span>}
                  <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" aria-hidden="true" />{x.units.get(c.unitId)}</span>
                  <span>Decided by: {c.level === "group" ? "group moderators (or unit admins)" : `admins of ${x.units.get(c.routeUnitId)} or above`}</span>
                </p>
                {subj && <div className="mt-3 flex items-center gap-2 text-sm"><UserAvatar src={subj.avatarImage} name={subj.displayName} size={28} /><span className="font-semibold">{subj.displayName}</span><span className="muted">@{subj.username}</span>{isMinor(subj.birthYear) && <span className="chip-warn">under 18</span>}{subj.warningCount > 0 && <span className="chip-warn">{subj.warningCount} warning{subj.warningCount === 1 ? "" : "s"}</span>}</div>}
                {photo && <img src={mediaUrl(`${photo.key}-sm.webp`)!} alt="Photo waiting for review" className="mt-3 max-h-48 rounded-xl" />}
                {prof && (
                  <div className="mt-3 flex flex-wrap items-start gap-4 rounded-xl bg-mist p-3 text-sm">
                    {prof.pendingAvatar && <div><p className="text-xs font-bold">New picture</p><UserAvatar src={prof.pendingAvatar} name="New" size={72} /></div>}
                    <div className="min-w-0 flex-1"><p className="text-xs font-bold">{prof.pendingBio !== null ? "New bio" : "Bio"}</p><p className="whitespace-pre-line">{prof.pendingBio ?? prof.bio ?? ""}</p></div>
                  </div>
                )}
                {!prof && c.preview && <p className="mt-3 whitespace-pre-line rounded-xl bg-mist/70 p-3">{c.preview}</p>}
                <div className="mt-2"><Flags flags={c.flags} /></div>
                <ActionForm action={decideCaseAction} submit={null} className="mt-3 space-y-2">
                  <input type="hidden" name="caseId" value={c.id} />
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input name="reason" className="input py-1.5 text-sm" placeholder="Note to the member / for the log (optional)" aria-label="Reason" />
                    <select name="days" defaultValue="7" className="input py-1.5 text-sm" aria-label="Suspension length"><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="365">1 year</option></select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button name="decision" value="approve" className="btn-primary btn-sm" data-testid="mod-approve"><Check className="h-4 w-4" aria-hidden="true" />{c.reason === "report" ? "Keep visible" : "Approve"}</button>
                    <button name="decision" value="hide" className="btn-soft btn-sm" data-testid="mod-hide"><EyeOff className="h-4 w-4" aria-hidden="true" />Hide</button>
                    <button name="decision" value="remove" className="btn-danger btn-sm" data-testid="mod-remove"><Trash2 className="h-4 w-4" aria-hidden="true" />Remove</button>
                    {c.subjectUserId && <button name="decision" value="warn" className="btn-soft btn-sm"><TriangleAlert className="h-4 w-4" aria-hidden="true" />Hide + warn</button>}
                    {c.subjectUserId && <button name="decision" value="suspend" className="btn-danger btn-sm"><Ban className="h-4 w-4" aria-hidden="true" />Remove + suspend</button>}
                    {c.reason === "report" && <button name="decision" value="dismiss" className="btn-ghost btn-sm"><X className="h-4 w-4" aria-hidden="true" />Dismiss report</button>}
                    <button name="decision" value="escalate" className="btn-ghost btn-sm" data-testid="mod-escalate"><ArrowUpCircle className="h-4 w-4" aria-hidden="true" />Escalate</button>
                  </div>
                </ActionForm>
              </li>
            );
          })}
          {!open.length && <li className="card p-6 text-center text-sm muted">Nothing waiting. Thank you for keeping CYON safe.</li>}
        </ul>
      </section>
      {recent.length > 0 && (
        <section aria-labelledby="recent-h">
          <h2 id="recent-h" className="font-serif text-xl font-semibold">Recent decisions</h2>
          <ul className="mt-3 divide-y divide-sage/40 rounded-2xl border border-sage/50 bg-white">
            {recent.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm"><span className="chip">{TARGET_LABEL[c.targetType as TargetType]}</span><span className="font-semibold capitalize">{c.resolution}</span><span className="muted">by {resolvers.get(c.resolvedBy) ?? "someone"} · {c.resolvedAt ? timeAgo(c.resolvedAt) : ""}</span><span className="min-w-0 flex-1 truncate muted">{c.preview}</span></li>)}
          </ul>
        </section>
      )}
      {sanctions.length > 0 && (
        <section aria-labelledby="sanctions-h">
          <h2 id="sanctions-h" className="font-serif text-xl font-semibold">Warnings and suspensions</h2>
          <ul className="mt-3 space-y-1 text-sm">{sanctions.map(({ s, name }) => <li key={s.id}><span className="font-semibold">{name}</span> · {s.kind}{s.until ? ` until ${s.until.toLocaleDateString("en-GB")}` : ""} · <span className="muted">{s.reason || "no note"} · {timeAgo(s.createdAt)}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}
