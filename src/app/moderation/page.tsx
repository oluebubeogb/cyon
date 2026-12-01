import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { getViewer } from "@/lib/auth";
import { isAdminAnywhere } from "@/lib/permissions";
import { ModerationQueue } from "@/components/moderation/ModerationQueue";

export const metadata = { title: "Moderation" };
export const dynamic = "force-dynamic";

/** Entry point from notifications: unit admins go to the admin area; group moderators get the queue here. */
export default async function ModerationHome() {
  const v = await getViewer();
  if (!v) redirect("/login?next=/moderation");
  if (isAdminAnywhere(v)) redirect("/admin/moderation");
  const [mod] = await db.select({ g: schema.groupMembers.groupId }).from(schema.groupMembers)
    .where(and(eq(schema.groupMembers.userId, v.id), eq(schema.groupMembers.status, "active"), inArray(schema.groupMembers.role, ["admin", "moderator"]))).limit(1);
  if (!mod) redirect("/groups");
  return <div className="container-page py-6 sm:py-10"><ModerationQueue v={v} /></div>;
}
