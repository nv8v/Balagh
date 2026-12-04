import { CalendarDays, Hash } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Labels, ReportStatus } from "@/data/database.types";
import { useSignedUrls } from "@/data/reports";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";

interface Props {
  reference: string;
  status: ReportStatus;
  createdAt: string;
  categoryLabels?: Labels;
  thumbnailPath?: string | null;
  className?: string;
}

/** Popup / side-panel content: thumbnail, category, status and date. Never shows personal data. */
export function ReportPopup({ reference, status, createdAt, categoryLabels, thumbnailPath, className }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const urls = useSignedUrls(thumbnailPath ? [thumbnailPath] : []);
  const url = thumbnailPath ? urls.data?.get(thumbnailPath) : undefined;

  return (
    <div className={cn("w-56 space-y-3", className)}>
      {url && <img src={url} alt={t("photos.alt", { index: 1, reference })} className="aspect-video w-full rounded-xl object-cover" loading="lazy" />}
      <div className="space-y-2">
        <p className="text-base font-semibold">{format.label(categoryLabels)}</p>
        <StatusBadge status={status} />
      </div>
      <dl className="space-y-1 text-sm text-text-muted">
        <div className="flex items-center gap-1.5">
          <dt>
            <CalendarDays aria-hidden className="size-4" />
            <span className="sr-only">{t("reportDetail.submittedOn")}</span>
          </dt>
          <dd>
            <time dateTime={createdAt}>{format.date(createdAt)}</time>
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt>
            <Hash aria-hidden className="size-4" />
            <span className="sr-only">{t("admin.reports.col_reference")}</span>
          </dt>
          <dd dir="ltr" className="font-mono">
            {reference}
          </dd>
        </div>
      </dl>
    </div>
  );
}
