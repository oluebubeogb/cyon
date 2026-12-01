import Link from "next/link";
import type { User } from "@/db/schema";
import { ActionForm } from "@/components/ActionForm";
import { updateMemberProfileAction } from "@/app/actions/profile";
import { PROFILE_FIELDS, DEFAULT_VIS, VIS_LABEL, GENDERS } from "@/lib/profile";
import { IconTitle } from "@/components/ui/Label";
import { IdCard, Eye, EyeOff } from "lucide-react";

/** Bio, gender and optional fields, each with its own "who can see this". */
export function ProfileEditor({ u, visible, minAge }: { u: User; visible: boolean; minAge: number }) {
  return (
    <section id="public-profile" className="card reveal scroll-mt-24 p-5" aria-labelledby="pp-h" data-testid="profile-editor">
      <IconTitle id="pp-h" icon={<IdCard />} className="text-xl">Your member profile</IconTitle>
      <p className={`mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${visible ? "bg-mist text-brand-dark" : "bg-amber-50 text-amber-900"}`}>
        {visible ? <Eye className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
        {visible
          ? <span>Other members can see your profile. <Link href={`/members/${u.username}`}>View it</Link>.</span>
          : <span>Your profile is private: members under {minAge} (or whose year of birth isn&apos;t set) are shown to others only as &ldquo;CYON member&rdquo;. You can still fill it in.</span>}
      </p>
      {(u.pendingBio !== null || u.pendingAvatar) && <p className="mt-2 chip-warn">A change is waiting for a moderator</p>}
      <ActionForm action={updateMemberProfileAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="bio">About me</label>
          <textarea id="bio" name="bio" rows={3} maxLength={600} defaultValue={u.pendingBio ?? u.bio} className="input" placeholder="A few words about you, your parish and what you love doing." />
        </div>
        {PROFILE_FIELDS.map((f) => {
          const cur = u.profileFields[f.key];
          return (
            <div key={f.key}>
              <label className="label" htmlFor={`f_${f.key}`}>{f.label} <span className="font-normal muted">(optional)</span></label>
              {f.key === "gender"
                ? <select id={`f_${f.key}`} name={`f_${f.key}`} defaultValue={cur?.value ?? u.gender ?? ""} className="input">{GENDERS.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}</select>
                : <input id={`f_${f.key}`} name={`f_${f.key}`} defaultValue={cur?.value ?? ""} maxLength={120} className="input" placeholder={f.placeholder} />}
              <select name={`v_${f.key}`} defaultValue={cur?.vis ?? DEFAULT_VIS[f.key]} className="input mt-1 py-1.5 text-sm" aria-label={`Who can see your ${f.label.toLowerCase()}`}>
                {(["public", "members", "private"] as const).map((v) => <option key={v} value={v}>{VIS_LABEL[v]}</option>)}
              </select>
            </div>
          );
        })}
      </ActionForm>
      <p className="mt-3 text-xs muted">Your year of birth is never shown. Contact details of members under 18 are never shown to others, whatever the setting.</p>
    </section>
  );
}
