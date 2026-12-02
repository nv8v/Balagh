import { ArrowLeft, ExternalLink } from "lucide-react";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { byId, useReferenceData } from "@/data/reference";
import { useReportDetail } from "@/data/reports";
import { cityView } from "@/features/report-submit/LocationSection";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { PhotoGallery } from "@/features/reports-ui/PhotoGallery";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { StatusTimeline } from "@/features/reports-ui/StatusTimeline";
import { useFormat } from "@/i18n/formatting";
import { Alert } from "@/shared/ui/Alert";
import { Card } from "@/shared/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/States";
import { AssignmentForm, StatusActions } from "./ReportActions";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));

export default function AdminReportDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const format = useFormat();
  const reference = useReferenceData();
  const report = useReportDetail(id);

  if (report.isPending || reference.isPending) return <LoadingState />;
  if (report.isError) return <div className="container-page py-10"><ErrorState error={report.error} onRetry={() => void report.refetch()} /></div>;
  if (!report.data || !reference.data) return <div className="container-page py-10"><EmptyState title={t("reportDetail.notFound")} /></div>;

  const data = report.data;
  const category = byId(reference.data.categories).get(data.category_id);
  const city = byId(reference.data.cities).get(data.city_id);
  const arrondissement = byId(reference.data.arrondissements).get(data.arrondissement_id);
  const neighborhood = data.neighborhood_id ? byId(reference.data.neighborhoods).get(data.neighborhood_id) : undefined;

  return (
    <div className="container-page space-y-6 py-6">
      <Link to="/admin/reports" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-link hover:underline">
        <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
        {t("admin.detail.back")}
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <CategoryIcon icon={category?.icon} />
        <div className="me-auto">
          <h1 dir="ltr" className="font-mono text-2xl font-bold rtl:text-end">
            {data.reference}
          </h1>
          <p className="text-text-muted">{format.label(category?.labels)}</p>
        </div>
        <StatusBadge status={data.status} />
      </div>

      {data.status === "rejected" && (
        <Alert tone="danger" title={t("reportDetail.rejectedTitle")}>
          <span dir="auto">{data.rejection_reason}</span>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-text-muted">{t("reportDetail.description")}</dt>
                <dd dir="auto" className="text-base">{data.description}</dd>
              </div>
              <div>
                <dt className="text-text-muted">{t("reportDetail.location")}</dt>
                <dd>{[format.label(neighborhood?.labels), format.label(arrondissement?.labels)].filter(Boolean).join(" · ")}</dd>
                {data.address && <dd dir="auto" className="text-text-muted">{data.address}</dd>}
                <dd>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${data.lat}&mlon=${data.lng}#map=18/${data.lat}/${data.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 text-link hover:underline"
                  >
                    {t("admin.detail.openMap")}
                    <ExternalLink aria-hidden className="size-3.5" />
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">{t("reportDetail.submittedOn")}</dt>
                <dd>{format.dateTime(data.created_at)}</dd>
                <dt className="mt-2 text-text-muted">{t("admin.detail.visibility")}</dt>
                <dd>{data.is_public ? t("admin.detail.public") : t("admin.detail.hidden")}</dd>
              </div>
            </dl>
            <h2 className="font-semibold">{t("photos.title")}</h2>
            <PhotoGallery photos={data.report_images} reference={data.reference} />
          </Card>

          {city && (
            <Suspense fallback={<LoadingState label={t("map.loading")} />}>
              <ReportsMap
                className="h-72"
                label={t("reportDetail.mapLabel")}
                view={{ ...cityView(city), center: [data.lat, data.lng], zoom: 17 }}
                points={[{ id: data.id, lat: data.lat, lng: data.lng, status: data.status }]}
              />
            </Suspense>
          )}

          <Card className="p-5">
            <h2 className="mb-4 font-semibold">{t("reportDetail.timeline")}</h2>
            <StatusTimeline history={data.status_history} audience="staff" />
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold">{t("admin.detail.statusTitle")}</h2>
            <StatusActions key={data.status} report={data} />
          </Card>
          <Card className="p-5">
            <h2 className="mb-4 font-semibold">{t("admin.detail.assignmentTitle")}</h2>
            <AssignmentForm key={`${data.category_id}-${data.department_id}-${data.is_public}`} report={data} reference={reference.data} />
          </Card>
        </div>
      </div>
    </div>
  );
}
