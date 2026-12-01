import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { MapPin, Users, Church, ShieldCheck, ArrowLeft, Pencil } from "lucide-react";
import { db, schema } from "@/db";
import { getViewer } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { canSeeProfile } from "@/lib/profile-visibility";
import { visibleFields } from "@/lib/profile";
import { isMinor } from "@/lib/permissions";
import { buildUrls } from "@/lib/units";
import { UserAvatar } from "@/components/ui/Avatar";
import { ReportButton } from "@/components/moderation/ReportButton";

export const dynamic = "force-dynamic";

async function load(username: string) {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.username, username.toLowerCase()));
  return u ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  const u = await load((await params).username);
  const v = await getViewer();
  const { profileMinAge } = await getSettings();
  return { title: u && u.status !== "suspended" && canSeeProfile(u, v, profileMinAge) ? u.displayName : "Member", robots: { index: false } };
}

/**
 * A member's profile. Members below the minimum age (or hidden by a moderator) get a plain 404 for
 * everyone except themselves, so the page doesn't even confirm the account exists.
 */
export default async function MemberProfile({ params }: { params: Promise<{ username: string }> }) {
  const u = await load((await params).username);
  const v = await getViewer();
  const { profileMinAge } = await getSettings();
  if (!u || u.status === "suspended" || !canSeeProfile(u, v, profileMinAge)) notFound();
  const self = v?.id === u.id;
  const fields = visibleFields(u.profileFields, { self, signedIn: !!v, subjectIsMinor: isMinor(u.birthYear) });
  const memberships = await db.select({ unit: schema.units }).from(schema.memberships).innerJoin(schema.units, eq(schema.units.id, schema.memberships.unitId))
    .where(and(eq(schema.memberships.userId, u.id), eq(schema.memberships.status, "approved")));
  const adminOf = await db.select({ unit: schema.units }).from(schema.unitAdmins).innerJoin(schema.units, eq(schema.units.id, schema.unitAdmins.unitId)).where(eq(schema.unitAdmins.userId, u.id));
  const urls = await buildUrls([...memberships, ...adminOf].map((m) => m.unit));
  // Groups: public groups for everyone signed in; private ones only if the viewer is in them too.
  const gm = v ? await db.select({ g: schema.groups, role: schema.groupMembers.role }).from(schema.groupMembers).innerJoin(schema.groups, eq(schema.groups.id, schema.groupMembers.groupId))
    .where(and(eq(schema.groupMembers.userId, u.id), eq(schema.groupMembers.status, "active"))) : [];
  const mineIds = v && gm.length ? new Set((await db.select({ id: schema.groupMembers.groupId }).from(schema.groupMembers).where(and(eq(schema.groupMembers.userId, v.id), eq(schema.groupMembers.status, "active"), inArray(schema.groupMembers.groupId, gm.map((x) => x.g.id))))).map((r) => r.id)) : new Set<string>();
  const groups = gm.filter((x) => !x.g.archivedAt && (self || x.g.visibility === "public" || mineIds.has(x.g.id)));
  const bio = self ? (u.pendingBio ?? u.bio) : u.bio;
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Link href="/members" className="link-arrow text-sm font-semibold"><ArrowLeft aria-hidden="true" />Members</Link>
      <section className="card mt-4 overflow-hidden" data-testid="member-profile">
        <div className="profile-hero h-28 sm:h-36" aria-hidden="true" />
        <div className="-mt-14 px-5 pb-6 sm:px-8">
          <UserAvatar src={self ? (u.pendingAvatar ?? u.avatarImage) : u.avatarImage} name={u.displayName} size={112} className="shadow-lg ring-4" />
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="font-serif text-3xl font-semibold">{u.displayName}</h1>
              <p className="muted">@{u.username}{u.isSuperAdmin && <span className="chip-gold ml-2">National admin</span>}</p>
            </div>
            {self ? <Link href="/account#public-profile" className="btn-soft btn-sm"><Pencil className="h-4 w-4" aria-hidden="true" />Edit profile</Link> : v && <ReportButton targetType="profile" targetId={u.id} label="Report profile" />}
          </div>
          {bio && <p className="mt-4 whitespace-pre-line text-[17px]">{bio}</p>}
          {self && (u.pendingBio !== null || u.pendingAvatar) && <p className="mt-2 chip-warn">Only you see the change waiting for review</p>}
          {fields.length > 0 && (
            <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.key}><dt className="text-xs font-bold uppercase tracking-wider text-gold-dark">{f.label}</dt>
                  <dd className="mt-0.5">{f.key === "website" ? <a href={f.value} rel="nofollow noopener noreferrer" target="_blank">{f.value.replace(/^https?:\/\//, "")}</a> : f.key === "location" ? <><MapPin className="mr-1 inline h-4 w-4 text-brand" aria-hidden="true" />{f.value}</> : f.value}</dd></div>
              ))}
            </dl>
          )}
        </div>
      </section>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <section className="card p-5" aria-labelledby="units-h">
          <h2 id="units-h" className="icon-title text-lg"><span className="icon-bubble" aria-hidden="true"><Church /></span>Units</h2>
          <ul className="mt-3 space-y-2">
            {memberships.map(({ unit }) => <li key={unit.id}><Link href={urls[unit.id] ?? "/"}>{unit.name}</Link></li>)}
            {adminOf.map(({ unit }) => <li key={`a${unit.id}`} className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" /><Link href={urls[unit.id] ?? "/"}>{unit.name}</Link> <span className="text-xs muted">admin</span></li>)}
            {!memberships.length && !adminOf.length && <li className="text-sm muted">Not in a unit yet.</li>}
          </ul>
        </section>
        <section className="card p-5" aria-labelledby="groups-h">
          <h2 id="groups-h" className="icon-title text-lg"><span className="icon-bubble" aria-hidden="true"><Users /></span>Groups</h2>
          <ul className="mt-3 space-y-2">
            {groups.map(({ g, role }) => <li key={g.id}><Link href={`/groups/${g.id}`}>{g.name}</Link>{role !== "member" && <span className="ml-1 text-xs muted">{role}</span>}</li>)}
            {!groups.length && <li className="text-sm muted">{v ? "No public groups." : "Sign in to see groups."}</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
