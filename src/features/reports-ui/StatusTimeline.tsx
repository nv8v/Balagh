import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReportDetail } from "@/data/reports";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";
import { StatusBadge } from "./StatusBadge";

type HistoryEntry = ReportDetail["status_history"][number];

/** History from status_history, newest first. Staff see authors and internal notes. */
export function StatusTimeline({ history, audience }: { history: readonly HistoryEntry[]; audience: "citizen" | "staff" }) {
  const { t } = useTranslation();
  const format = useFormat();
  const entries = [...history].reverse();

  return (
    <ol className="space-y-0">
      {entries.map((entry, index) => {
        const author =
          entry.from_status === null
            ? audience === "citizen"
              ? t("timeline.you")
              : t("timeline.reporter")
            : audience === "staff"
              ? entry.author?.display_name || t(`roles.${entry.author?.role ?? "admin"}`)
              : t("timeline.administration");
        return (
          <li key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
            {index < entries.length - 1 && <span aria-hidden className="absolute start-[0.6875rem] top-6 bottom-0 w-px bg-border-strong" />}
            <span
              aria-hidden
              className={cn(
                "relative mt-1 size-[1.375rem] shrink-0 rounded-full border-4",
                index === 0 ? "border-accent bg-primary" : "border-surface bg-border-strong",
              )}
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={entry.to_status} />
                {entry.is_internal && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted">
                    <Lock aria-hidden className="size-3.5" />
                    {t("timeline.internal")}
                  </span>
                )}
              </div>
              <p className="text-sm text-text-muted">
                {author} · <time dateTime={entry.created_at}>{format.dateTime(entry.created_at)}</time>
              </p>
              {entry.note && (
                <p className="rounded-xl border border-border bg-surface-muted p-3" dir="auto">
                  {entry.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
