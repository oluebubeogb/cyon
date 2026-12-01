import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, UsersRound } from "lucide-react";
import { getViewer } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { memberDirectory } from "@/lib/people";
import { UserAvatar } from "@/components/ui/Avatar";
import { PageHeading } from "@/components/ui/PageHeading";

export const metadata = { title: "Members" };
export const dynamic = "force-dynamic";

/**
 * Member directory (signed-in members only). Members below the minimum profile age, and profiles hidden
 * by a moderator, are filtered out in SQL, so they never reach the page.
 */
export default async function Members({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const v = await getViewer();
  if (!v) redirect("/login?next=/members");
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const { profileMinAge } = await getSettings();
  const rows = await memberDirectory(q, profileMinAge);
  return (
    <div className="container-page max-w-4xl py-6 sm:py-10">
      <PageHeading icon={<UsersRound />}>Members</PageHeading>
      <p className="mt-1 muted">Young Catholics across Nigeria. Members under {profileMinAge} are kept private and never listed.</p>
      <form className="groups-search mt-5" role="search" action="/members">
        <Search className="h-5 w-5 text-ink/40" aria-hidden="true" />
        <input name="q" defaultValue={q} placeholder="Search by name or username" aria-label="Search members" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink/40" />
        <button className="btn-soft btn-sm">Search</button>
      </form>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2" data-testid="member-directory">
        {rows.map((m) => (
          <li key={m.id}>
            <Link href={`/members/${m.username}`} className="card flex items-center gap-3 p-3 no-underline hover:border-brand/40">
              <UserAvatar src={m.avatarImage} name={m.displayName} size={48} />
              <span className="min-w-0"><span className="block truncate font-semibold text-ink">{m.displayName}</span><span className="block truncate text-xs muted">@{m.username}{m.unit ? ` · ${m.unit}` : ""}</span>{m.bio && <span className="block truncate text-sm text-ink/70">{m.bio}</span>}</span>
            </Link>
          </li>
        ))}
        {!rows.length && <li className="card p-6 text-center muted sm:col-span-2">No members found.</li>}
      </ul>
    </div>
  );
}
