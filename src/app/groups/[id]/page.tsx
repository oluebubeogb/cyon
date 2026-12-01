import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Users, MessagesSquare, Info, CalendarDays, Newspaper, Lock, Globe2, Mail, ShieldCheck, Sparkles, MapPin, Trash2, BadgeCheck, Clock, UserPlus, Flag } from "lucide-react";
import { getViewer } from "@/lib/auth";
import { accessFor, getGroup, groupName, memberCounts } from "@/lib/groups";
import { feedFor, groupMemberList, upcomingGroupEvents } from "@/lib/group-feed";
import { getChain, urlFromChain } from "@/lib/units";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import { UserAvatar } from "@/components/ui/Avatar";
import { ActionForm } from "@/components/ActionForm";
import { ReportButton } from "@/components/moderation/ReportButton";
import { requestJoinAction, cancelRequestAction } from "@/app/actions/groups";
import { createGroupPostAction, deleteGroupPostAction, createGroupEventAction, deleteGroupEventAction } from "@/app/actions/group-feed";
import { addCommentAction } from "@/app/actions/community";
import { fmtDateTime, timeAgo } from "@/lib/format";
import { NEUTRAL_LABEL } from "@/lib/profile-visibility";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const g = await getGroup((await params).id);
  return { title: g ? groupName(g, g.unit) : "Group" };
}

const VIS = {
  public: { label: "Public group", Icon: Globe2, note: "Anyone signed in can read it and join." },
  private: { label: "Private group", Icon: Lock, note: "Only members can read it. Ask to join and an admin decides." },
  invite: { label: "Invite-only group", Icon: Mail, note: "Only members can read it, and people join by invitation." },
} as const;
const CATEGORY: Record<string, string> = { interest: "Interest group", choir: "Choir", committee: "Committee", ministry: "Ministry", other: "Group" };

function Person({ name, avatar, username, sub }: { name: string; avatar: string | null; username: string | null; sub?: string }) {
  const inner = <><UserAvatar src={avatar} name={name} size={36} /><span className="min-w-0"><span className="block truncate font-semibold text-ink">{name}</span>{sub && <span className="block truncate text-xs muted">{sub}</span>}</span></>;
  return username ? <Link href={`/members/${username}`} className="flex min-w-0 items-center gap-2.5 no-underline">{inner}</Link> : <span className="flex min-w-0 items-center gap-2.5">{inner}</span>;
}

export default async function GroupHome({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; m?: string; created?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (sp.m) redirect(`/groups/${id}/chat?m=${encodeURIComponent(sp.m)}`);
  const v = await getViewer();
  if (!v) redirect(`/login?next=/groups/${id}`);
  const g = await getGroup(id);
  if (!g) notFound();
  const a = await accessFor(v, g);
  // Invite-only groups don't exist for outsiders (unless invited).
  if (g.kind === "custom" && g.visibility === "invite" && !a.canRead && a.status !== "invited") notFound();
  const name = groupName(g, g.unit);
  const count = (await memberCounts([g]))[g.id];
  const unitHref = urlFromChain(await getChain(g.unit));
  const tab = sp.tab === "events" || sp.tab === "members" ? sp.tab : "feed";
  const vis = VIS[(g.kind === "unit" ? "private" : g.visibility) as keyof typeof VIS] ?? VIS.public;

  const [feed, events, members] = a.canRead ? await Promise.all([
    tab === "feed" ? feedFor(g.id, v.id) : Promise.resolve([]),
    tab === "events" || tab === "feed" ? upcomingGroupEvents(g.id, tab === "feed" ? 3 : 30) : Promise.resolve([]),
    tab === "members" ? groupMemberList(g, v.id) : Promise.resolve(null),
  ]) : [[], [], null];
  const canPost = a.canPost && v.status === "verified";

  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Link href="/groups" className="link-arrow text-sm font-semibold"><ArrowLeft aria-hidden="true" />Groups</Link>
      {sp.created && <p role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-mist px-3 py-2 text-sm text-brand-dark"><Sparkles className="h-4 w-4" aria-hidden="true" />Group created. Invite people from Group info, then say hello in the feed.</p>}

      <section className="card mt-4 overflow-hidden" data-testid="group-header">
        <div className="group-hero"><GroupAvatar group={g} unit={g.unit} size={84} /></div>
        <div className="px-5 pb-5 pt-3 text-center sm:px-8">
          <h1 className="font-serif text-2xl font-semibold" data-testid="group-name">{name}</h1>
          <p className="mt-1 text-sm muted">{g.kind === "unit" ? <>Everyone in <Link href={unitHref}>{g.unit.name}</Link></> : <>{CATEGORY[g.category] ?? "Group"} in <Link href={unitHref}>{g.unit.name}</Link></>} · {count} member{count === 1 ? "" : "s"}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5">
            <span className="chip" title={vis.note}><vis.Icon className="h-3.5 w-3.5" aria-hidden="true" />{g.kind === "unit" ? "Unit members" : vis.label}</span>
            {g.official && <span className="chip-gold"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />Official unit group</span>}
            {a.isModerator && <span className="chip"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{a.isAdmin ? "You're an admin" : "You're a moderator"}</span>}
          </div>
          {g.description && <p className="mx-auto mt-3 max-w-md whitespace-pre-line text-ink/75">{g.description}</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {a.status === "member" && <Link href={`/groups/${g.id}/chat`} className="btn-soft btn-sm"><MessagesSquare className="h-4 w-4" aria-hidden="true" />Chat</Link>}
            <Link href={`/groups/${g.id}/info`} className="btn-ghost btn-sm"><Info className="h-4 w-4" aria-hidden="true" />Group info</Link>
            {a.isModerator && <Link href="/moderation" className="btn-ghost btn-sm" data-testid="group-mod-queue"><Flag className="h-4 w-4" aria-hidden="true" />Moderation queue</Link>}
            {g.kind === "custom" && a.status === "pending" && (
              <ActionForm action={cancelRequestAction} submit={null} className="flex items-center gap-2"><input type="hidden" name="groupId" value={g.id} /><span className="chip-warn"><Clock className="h-3.5 w-3.5" aria-hidden="true" />Request waiting</span><button className="btn-ghost btn-sm">Withdraw</button></ActionForm>
            )}
            {g.kind === "custom" && (a.status === "none" || a.status === "declined" || a.status === "invited") && v.status === "verified" && g.visibility !== "invite" || a.status === "invited" ? (
              <ActionForm action={requestJoinAction} submit={<><UserPlus className="h-4 w-4" aria-hidden="true" />{a.status === "invited" ? "Accept invitation" : g.visibility === "public" ? "Join group" : "Ask to join"}</>} submitClass="btn-primary btn-sm" className="flex" pendingText="…">
                <input type="hidden" name="groupId" value={g.id} />
              </ActionForm>
            ) : null}
            {g.kind === "unit" && a.status !== "member" && <Link href={unitHref} className="btn-primary btn-sm"><Users className="h-4 w-4" aria-hidden="true" />Join {g.unit.name}</Link>}
          </div>
        </div>
      </section>

      {!a.canRead ? (
        <p className="card mt-5 flex items-center justify-center gap-2 p-6 text-sm muted"><Lock className="h-4 w-4" aria-hidden="true" />Only members can see this group&apos;s posts, events and members.</p>
      ) : (
        <>
          <nav className="seg-tabs mt-5" aria-label="Group sections">
            <Link href={`/groups/${g.id}`} aria-current={tab === "feed" ? "page" : undefined} className="seg-tab"><Newspaper aria-hidden="true" />Feed</Link>
            <Link href={`/groups/${g.id}?tab=events`} aria-current={tab === "events" ? "page" : undefined} className="seg-tab"><CalendarDays aria-hidden="true" />Events</Link>
            <Link href={`/groups/${g.id}?tab=members`} aria-current={tab === "members" ? "page" : undefined} className="seg-tab" data-testid="tab-members"><Users aria-hidden="true" />Members</Link>
          </nav>

          {tab === "feed" && (
            <div className="mt-5 space-y-4" data-testid="group-feed">
              {events.length > 0 && (
                <div className="card p-4"><p className="text-xs font-bold uppercase tracking-wider text-gold-dark">Coming up</p>
                  <ul className="mt-2 space-y-1.5">{events.map((e) => <li key={e.id} className="flex items-center gap-2 text-sm"><CalendarDays className="h-4 w-4 text-brand" aria-hidden="true" /><span className="font-semibold">{e.title}</span><span className="muted">· {fmtDateTime(e.startsAt)}</span></li>)}</ul>
                </div>
              )}
              {canPost ? (
                <div className="card p-4">
                  <ActionForm action={createGroupPostAction} submit="Post" resetOnSuccess className="space-y-2" pendingText="Posting…">
                    <input type="hidden" name="groupId" value={g.id} />
                    <label htmlFor="post-body" className="sr-only">Write a post</label>
                    <textarea id="post-body" name="body" rows={3} maxLength={3000} required className="input" placeholder={`Share something with ${name}…`} />
                    <p className="text-xs muted">Posts are checked by keywords; posts by members under 18 are reviewed by a moderator first. Please don&apos;t share phone numbers or addresses.</p>
                  </ActionForm>
                </div>
              ) : a.status !== "member" ? <p className="text-sm muted">Join the group to post and comment.</p> : null}
              {feed.length === 0 && <p className="card p-6 text-center muted">No posts yet. Start the conversation!</p>}
              {feed.map((p) => (
                <article key={p.id} className="card p-4" data-testid="group-post">
                  <div className="flex items-center gap-2">
                    <Person name={p.author.displayName} avatar={p.author.avatarImage} username={p.author.username} sub={timeAgo(p.createdAt)} />
                    {p.status !== "visible" && <span className="chip-warn ml-auto">Waiting for review</span>}
                  </div>
                  <p className="mt-3 whitespace-pre-line">{p.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {p.authorId !== v.id && p.status === "visible" && <ReportButton targetType="group_post" targetId={p.id} />}
                    {(p.authorId === v.id || a.isModerator) && (
                      <ActionForm action={deleteGroupPostAction} submit={null} className="contents"><input type="hidden" name="postId" value={p.id} /><button className="inline-flex items-center gap-1 text-xs text-red-700"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />{p.authorId === v.id ? "Delete" : "Remove"}</button></ActionForm>
                    )}
                  </div>
                  {(p.comments.length > 0 || (canPost && p.status === "visible")) && (
                    <div className="mt-3 space-y-2 border-t border-sage/40 pt-3">
                      {p.comments.map((c) => (
                        <div key={c.id} className="rounded-xl bg-mist/70 px-3 py-2 text-sm">
                          <span className="font-semibold">{c.author.displayName}</span> <span className="muted">· {timeAgo(c.createdAt)}</span>{c.status !== "visible" && <span className="chip-warn ml-2">Waiting for review</span>}
                          <p className="whitespace-pre-line">{c.body}</p>
                          {c.authorId !== v.id && c.status === "visible" && <ReportButton targetType="comment" targetId={c.id} />}
                        </div>
                      ))}
                      {canPost && p.status === "visible" && (
                        <ActionForm action={addCommentAction} submit="Reply" submitClass="btn-soft btn-sm" resetOnSuccess className="flex gap-2">
                          <input type="hidden" name="targetType" value="group_post" /><input type="hidden" name="targetId" value={p.id} />
                          <label htmlFor={`c-${p.id}`} className="sr-only">Write a comment</label>
                          <input id={`c-${p.id}`} name="body" maxLength={1500} required className="input py-1.5 text-sm" placeholder="Write a comment…" />
                        </ActionForm>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {tab === "events" && (
            <div className="mt-5 space-y-4" data-testid="group-events">
              {a.isModerator && !g.archivedAt && (
                <details className="card p-4"><summary className="cursor-pointer font-semibold">Add an event</summary>
                  <ActionForm action={createGroupEventAction} submit="Add event" resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="groupId" value={g.id} />
                    <div className="sm:col-span-2"><label className="label" htmlFor="ev-title">Title</label><input id="ev-title" name="title" required className="input" /></div>
                    <div><label className="label" htmlFor="ev-when">Date and time</label><input id="ev-when" name="startsAt" type="datetime-local" required className="input" /></div>
                    <div><label className="label" htmlFor="ev-venue">Venue</label><input id="ev-venue" name="venue" className="input" /></div>
                    <div className="sm:col-span-2"><label className="label" htmlFor="ev-desc">Details</label><textarea id="ev-desc" name="description" rows={2} className="input" /></div>
                  </ActionForm>
                </details>
              )}
              {events.length === 0 ? <p className="card p-6 text-center muted">No upcoming events.</p> : events.map((e) => (
                <article key={e.id} className="card flex gap-4 p-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-mist text-center leading-tight text-brand-dark"><span className="text-xs font-bold uppercase">{new Date(e.startsAt).toLocaleString("en-GB", { month: "short", timeZone: "Africa/Lagos" })}</span><span className="text-xl font-bold">{new Date(e.startsAt).toLocaleString("en-GB", { day: "numeric", timeZone: "Africa/Lagos" })}</span></div>
                  <div className="min-w-0 flex-1"><h3 className="font-serif text-lg font-semibold">{e.title}</h3><p className="text-sm muted">{fmtDateTime(e.startsAt)}{e.venue && <> · <MapPin className="inline h-3.5 w-3.5" aria-hidden="true" /> {e.venue}</>}</p>{e.description && <p className="mt-1 text-sm">{e.description}</p>}</div>
                  {a.isModerator && <ActionForm action={deleteGroupEventAction} submit={null} className="contents"><input type="hidden" name="eventId" value={e.id} /><button className="chat-icon-btn small text-red-700" aria-label={`Remove ${e.title}`}><Trash2 /></button></ActionForm>}
                </article>
              ))}
            </div>
          )}

          {tab === "members" && members && (
            <section className="card mt-5 p-5" data-testid="group-members">
              <h2 className="icon-title text-lg"><span className="icon-bubble" aria-hidden="true"><Users /></span>Members <span className="text-base font-normal muted">({count})</span></h2>
              <ul className="mt-3 divide-y divide-sage/40">
                {members.shown.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5">
                    <Person name={m.name} avatar={m.avatar} username={m.username} sub={m.unitName} />
                    {m.role !== "member" && <span className="chip ml-auto"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{m.role === "admin" ? "Admin" : "Moderator"}</span>}
                  </li>
                ))}
                {members.hiddenCount > 0 && (
                  <li className="flex items-center gap-3 py-2.5" data-testid="hidden-members">
                    <UserAvatar name="C M" size={36} />
                    <span className="text-sm"><span className="font-semibold">{NEUTRAL_LABEL}{members.hiddenCount > 1 ? "s" : ""}</span> <span className="muted">· {members.hiddenCount} member{members.hiddenCount === 1 ? "" : "s"} not shown</span></span>
                  </li>
                )}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
