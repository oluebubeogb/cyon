import { ActionForm } from "@/components/ActionForm";
import { reportAction } from "@/app/actions/community";
import { Flag } from "lucide-react";

/** Small "Report" disclosure used on every kind of member content and on profiles. */
export function ReportButton({ targetType, targetId, label = "Report" }: { targetType: string; targetId: string; label?: string }) {
  return (
    <details className="text-xs" data-testid={`report-${targetType}`}>
      <summary className="inline-flex cursor-pointer items-center gap-1 muted"><Flag className="h-3.5 w-3.5" aria-hidden="true" />{label}</summary>
      <ActionForm action={reportAction} submit="Send report" submitClass="btn-soft btn-sm" className="mt-2 flex flex-wrap gap-2">
        <input type="hidden" name="targetType" value={targetType} /><input type="hidden" name="targetId" value={targetId} />
        <label className="sr-only" htmlFor={`r-${targetId}`}>Reason</label>
        <input id={`r-${targetId}`} name="reason" className="input max-w-xs py-1.5 text-sm" placeholder="What's wrong? (optional)" />
      </ActionForm>
    </details>
  );
}
