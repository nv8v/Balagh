import { useTranslation } from "react-i18next";
import type { ReportStatus } from "@/data/database.types";
import { cn } from "@/shared/lib/cn";

const tones: Record<ReportStatus, string> = {
  submitted: "bg-status-submitted-bg text-status-submitted",
  under_review: "bg-status-under-review-bg text-status-under-review",
  accepted: "bg-status-accepted-bg text-status-accepted",
  in_progress: "bg-status-in-progress-bg text-status-in-progress",
  resolved: "bg-status-resolved-bg text-status-resolved",
  rejected: "bg-status-rejected-bg text-status-rejected",
};

export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  const { t } = useTranslation();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap", tones[status], className)}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {t(`status.${status}`)}
    </span>
  );
}
