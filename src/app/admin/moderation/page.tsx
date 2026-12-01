import { requireAdminViewer } from "@/lib/admin-page";
import { ModerationQueue } from "@/components/moderation/ModerationQueue";

export const dynamic = "force-dynamic";

export default async function Moderation() {
  const v = await requireAdminViewer("/admin/moderation"); if (!v) return null;
  return <ModerationQueue v={v} />;
}
