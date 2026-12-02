import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ReportStatus } from "@/data/database.types";
import { byId, defaultCity, useReferenceData } from "@/data/reference";
import { usePublicReports } from "@/data/reports";
import { reportStatuses } from "@/domain/status";
import { ReportPopup } from "@/features/map/ReportPopup";
import { cityView } from "@/features/report-submit/LocationSection";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { useFormat } from "@/i18n/formatting";
import { Alert } from "@/shared/ui/Alert";
import { Select } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, LoadingState } from "@/shared/ui/States";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));
const publicStatuses = reportStatuses.filter((status) => status !== "rejected");

export default function PublicMapPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const reference = useReferenceData();
  const city = defaultCity(reference.data);
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<ReportStatus | "">("");
  const reports = usePublicReports({ cityId: city?.id, categoryId: categoryId || undefined, status: status || undefined });
  const categories = byId(reference.data?.categories ?? []);
  const reportsById = byId(reports.data ?? []);

  if (reference.isPending) return <LoadingState />;
  if (reference.isError) return <div className="container-page py-10"><ErrorState error={reference.error} onRetry={() => void reference.refetch()} /></div>;
  if (!city) return null;

  return (
    <div className="container-page space-y-4 pb-10">
      <PageHeader title={t("publicMap.title")} description={t("publicMap.subtitle", { city: format.label(city.labels) })} />

      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-sm font-medium">{t("filters.category")}</span>
          <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">{t("filters.all")}</option>
            {reference.data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {format.label(category.labels)}
              </option>
            ))}
          </Select>
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">{t("filters.status")}</span>
          <Select value={status} onChange={(event) => setStatus(event.target.value as ReportStatus | "")}>
            <option value="">{t("filters.all")}</option>
            {publicStatuses.map((value) => (
              <option key={value} value={value}>
                {t(`status.${value}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div aria-live="polite" className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">{reports.isSuccess ? t("publicMap.count", { count: reports.data.length }) : null}</p>
        <ul className="flex flex-wrap gap-2" aria-label={t("publicMap.legend")}>
          {publicStatuses.map((value) => (
            <li key={value}>
              <StatusBadge status={value} />
            </li>
          ))}
        </ul>
      </div>

      {reports.isError && <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />}
      {reports.isSuccess && reports.data.length === 0 && <Alert tone="info">{t("publicMap.empty")}</Alert>}

      <Suspense fallback={<LoadingState label={t("map.loading")} />}>
        <ReportsMap
          className="h-[60vh] min-h-80"
          view={cityView(city)}
          label={t("publicMap.mapLabel")}
          points={reports.data ?? []}
          renderPopup={(point) => {
            const report = reportsById.get(point.id);
            return report ? (
              <ReportPopup
                reference={report.reference}
                status={report.status}
                createdAt={report.created_at}
                categoryLabels={categories.get(report.category_id)?.labels}
                thumbnailPath={report.thumbnail_path}
              />
            ) : null;
          }}
        />
      </Suspense>
      <p className="text-sm text-text-muted">{t("publicMap.privacy")}</p>
    </div>
  );
}
