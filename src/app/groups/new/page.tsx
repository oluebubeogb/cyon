import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, or, like } from "drizzle-orm";
import { ArrowLeft, Users } from "lucide-react";
import { db, schema } from "@/db";
import { getViewer } from "@/lib/auth";
import { pathIds } from "@/lib/units";
import { ActionForm } from "@/components/ActionForm";
import { createGroupAction } from "@/app/actions/groups";
import { NameSuggest } from "@/components/groups/NameSuggest";

export const metadata = { title: "New group" };
export const dynamic = "force-dynamic";

/** Any verified member can start a group in their parish (or a unit above it); unit admins can make it official. */
export default async function NewGroup({ searchParams }: { searchParams: Promise<{ unit?: string }> }) {
  const v = await getViewer();
  if (!v) redirect("/login?next=/groups/new");
  if (v.status !== "verified") redirect("/groups");
  const mine = await db.select({ path: schema.units.path }).from(schema.memberships).innerJoin(schema.units, eq(schema.units.id, schema.memberships.unitId))
    .where(and(eq(schema.memberships.userId, v.id), eq(schema.memberships.status, "approved")));
  const chainIds = [...new Set(mine.flatMap((m) => pathIds(m.path)))];
  const conds = [];
  if (chainIds.length) conds.push(inArray(schema.units.id, chainIds));
  if (!v.isSuperAdmin) for (const p of v.adminPaths) conds.push(like(schema.units.path, `${p}%`));
  const units = await db.select({ id: schema.units.id, name: schema.units.name, depth: schema.units.depth, level: schema.units.level, path: schema.units.path }).from(schema.units)
    .where(v.isSuperAdmin ? undefined : conds.length ? or(...conds) : eq(schema.units.id, "00000000-0000-0000-0000-000000000000")).orderBy(asc(schema.units.path)).limit(400);
  const isAdminOf = (path: string) => v.isSuperAdmin || v.adminPaths.some((p) => path.startsWith(p));
  const anyAdmin = units.some((u) => isAdminOf(u.path));
  const minDepth = units.length ? Math.min(...units.map((u) => u.depth)) : 0;
  const sp = await searchParams;
  const pre = units.find((u) => u.id === sp.unit)?.id ?? units.at(-1)?.id;
  return (
    <div className="container-page max-w-xl py-6 sm:py-10">
      <Link href="/groups" className="link-arrow text-sm font-semibold"><ArrowLeft aria-hidden="true" />Groups</Link>
      <h1 className="section-title mt-3 icon-title"><span className="icon-bubble" aria-hidden="true"><Users /></span>New group</h1>
      <p className="mt-2 text-ink/70">Start an interest group, a choir, a committee or a project team. You&apos;ll be its first admin and can appoint moderators. The admins of its unit (and above) can always step in.</p>
      {!units.length ? <p className="card mt-6 p-6 text-sm muted">Once your parish membership is approved you can start groups there.</p> : (
      <div className="card mt-6 p-5 sm:p-6">
        <ActionForm action={createGroupAction} submit="Create group" pendingText="Creating…">
          <div>
            <label className="label" htmlFor="unitId">Belongs to</label>
            <select id="unitId" name="unitId" defaultValue={pre} className="input" required>
              {units.map((u) => <option key={u.id} value={u.id}>{"\u2002".repeat(u.depth - minDepth)}{u.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="name">Group name</label>
            <input id="name" name="name" required minLength={3} maxLength={80} className="input" placeholder="e.g. St Mary's Youth Choir" />
            <NameSuggest target="name" items={[{ label: "Youth Choir", icon: "music" }, { label: "Football Team", icon: "heart" }, { label: "Planning Committee", icon: "crown" }, { label: `Youth Camp ${new Date().getFullYear()}`, icon: "tent" }]} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="category">Kind of group</label><select id="category" name="category" defaultValue="interest" className="input"><option value="interest">Interest group</option><option value="choir">Choir</option><option value="committee">Committee</option><option value="ministry">Ministry</option><option value="other">Other</option></select></div>
            <div><label className="label" htmlFor="visibility">Who can see and join</label><select id="visibility" name="visibility" defaultValue="public" className="input"><option value="public">Public: anyone can join</option><option value="private">Private: ask to join</option><option value="invite">Invite-only</option></select></div>
          </div>
          <div>
            <label className="label" htmlFor="description">What is it for? <span className="font-normal muted">(optional)</span></label>
            <textarea id="description" name="description" rows={3} maxLength={500} className="input" placeholder="Meeting times, who should join, what we share here…" />
          </div>
          {anyAdmin && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="official" className="h-4 w-4 accent-brand" />Make it the unit&apos;s official group (unit admins only)</label>}
        </ActionForm>
      </div>
      )}
    </div>
  );
}
