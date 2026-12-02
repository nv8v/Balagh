import { useTranslation } from "react-i18next";
import type { Labels, ReportStatus } from "@/data/database.types";
import { useSignedUrls } from "@/data/reports";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { useFormat } from "@/i18n/formatting";

interface Props {
  reference: string;
  status: ReportStatus;
  createdAt: string;
  categoryLabels?: Labels;
  thumbnailPath?: string | null;
}

/** Popup content: thumbnail, category, status and date. Never shows personal data. */
export function ReportPopup({ reference, status, createdAt, categoryLabels, thumbnailPath }: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const urls = useSignedUrls(thumbnailPath ? [thumbnailPath] : []);
  const url = thumbnailPath ? urls.data?.get(thumbnailPath) : undefined;

  return (
    <div className="w-52 space-y-2 text-sm">
      {url && <img src={url} alt={t("photos.alt", { index: 1, reference })} className="h-28 w-full rounded-lg object-cover" />}
      <p className="font-semibold">{format.label(categoryLabels)}</p>
      <StatusBadge status={status} />
      <p className="text-text-muted">
        <time dateTime={createdAt}>{format.date(createdAt)}</time> · <span dir="ltr">{reference}</span>
      </p>
    </div>
  );
}
