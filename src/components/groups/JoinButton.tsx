"use client";
import { useActionState } from "react";
import { UserPlus, Clock, Check } from "lucide-react";
import { requestJoinAction } from "@/app/actions/groups";

/** Compact join button for the Discover list: joins a public group at once, asks to join a private one. */
export function JoinButton({ groupId, visibility = "private" }: { groupId: string; visibility?: string }) {
  const [state, action, pending] = useActionState(requestJoinAction, null);
  if (state?.ok) return visibility === "public"
    ? <span className="chip" role="status"><Check className="h-3.5 w-3.5" aria-hidden="true" />Joined</span>
    : <span className="chip-warn" role="status"><Clock className="h-3.5 w-3.5" aria-hidden="true" />Requested</span>;
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="groupId" value={groupId} />
      <button className="btn-soft btn-sm" disabled={pending} aria-busy={pending} data-testid="join-group"><UserPlus className="h-4 w-4" aria-hidden="true" />{visibility === "public" ? "Join" : "Ask to join"}</button>
      {state?.error && <span role="alert" className="max-w-40 text-right text-xs text-red-700">{state.error}</span>}
    </form>
  );
}
