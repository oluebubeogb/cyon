import { db, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { getRoot } from "@/lib/units";
import { getViewer } from "@/lib/auth";
import { canManageUnit } from "@/lib/permissions";
import { renderMarkdown } from "@/lib/markdown";
import { EditPanel } from "@/components/Edit";
import { ActionForm } from "@/components/ActionForm";
import { MarkdownField } from "@/components/fields";
import { savePageAction } from "@/app/actions/units";
import { Heading as LiHeading } from "lucide-react";

export const metadata = { title: "Privacy and safeguarding" };

const DEFAULT = `**Who we are.** The Catholic Youth Organisation of Nigeria website is run by the national executive of the association.

**What we keep.** Your display name, username, year of birth (private, used only for safety settings), your parish memberships, and anything you post. Gender, email, phone and the other profile fields are optional.

**What others see.** Signed-in members can see your profile (name, photo, bio, units and groups) and any optional fields you chose to share, field by field. Members younger than the minimum profile age set by the national admins (13 by default) are never shown to other members or the public: they appear only as "CYON member" in directories, group member lists, search and bylines. Contact details of members under 18 are never shown to anyone else.

**Keeping everyone safe.** Every comment and prayer request is checked (keyword list and, when switched on, an AI safety check) before it appears. Posts, profile changes and photos by members under 18, and anything flagged, wait for a moderator. Members can report any profile, post, comment, photo or prayer request; reports go to the right group or unit moderators, and three reports hide an item until a person reviews it. AI may flag content but never decides. Wellbeing concerns are passed to the unit's admins, chaplain, patron and matron.

**Photos.** Uploaders confirm consent. Location data is removed. Admins approve every photo. Ask any admin to take a photo down and it will be removed within 48 hours.

**AI.** When enabled, short texts or photos (never names or contact details) are sent to Replicate for safety checks, alt text and draft translations. AI never publishes anything on its own.

**Your rights.** Under the Nigeria Data Protection Act 2023 you can ask to see, correct or delete your data. Speak to your parish admin or the national admins.`;

export default async function Privacy() {
  const root = await getRoot();
  const [page] = await db.select().from(schema.pages).where(and(eq(schema.pages.unitId, root.id), eq(schema.pages.kind, "privacy")));
  const v = await getViewer();
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="text-3xl font-semibold">{page?.title ?? "Privacy and safeguarding"}</h1>
      <div className="prose-cyon mt-4" dangerouslySetInnerHTML={{ __html: renderMarkdown(page?.body ?? DEFAULT) }} />
      {canManageUnit(v, root) && (
        <EditPanel label="Edit this page" className="mt-8">
          <ActionForm action={savePageAction}>
            <input type="hidden" name="unitId" value={root.id} /><input type="hidden" name="kind" value="privacy" />
            <div><label className="label icon-label" htmlFor="pt"><span className="icon-chip" aria-hidden="true"><LiHeading /></span>Title</label><input id="pt" name="title" defaultValue={page?.title ?? "Privacy and safeguarding"} className="input" /></div>
            <MarkdownField name="body" defaultValue={page?.body ?? DEFAULT} rows={18} />
          </ActionForm>
        </EditPanel>
      )}
    </div>
  );
}
