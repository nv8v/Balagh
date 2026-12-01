import type { ReportStatus } from "@/data/database.types";

export const reportStatuses: readonly ReportStatus[] = [
  "submitted",
  "under_review",
  "accepted",
  "in_progress",
  "resolved",
  "rejected",
];

/** Mirrors public.report_status_transitions; tests keep both in sync. The database is authoritative. */
export const statusTransitions: Readonly<Record<ReportStatus, readonly ReportStatus[]>> = {
  submitted: ["under_review", "rejected"],
  under_review: ["accepted", "rejected"],
  accepted: ["in_progress"],
  in_progress: ["resolved"],
  resolved: [],
  rejected: [],
};

export function nextStatuses(status: ReportStatus): readonly ReportStatus[] {
  return statusTransitions[status];
}

export function canTransition(from: ReportStatus, to: ReportStatus): boolean {
  return statusTransitions[from].includes(to);
}

export function isTerminal(status: ReportStatus): boolean {
  return statusTransitions[status].length === 0;
}

/** Steps shown in the citizen progress indicator (rejection is shown separately). */
export const lifecycleSteps: readonly ReportStatus[] = ["submitted", "under_review", "accepted", "in_progress", "resolved"];
