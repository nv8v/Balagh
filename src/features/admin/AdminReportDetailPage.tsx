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
      <Link to="/admin/reports" className="group inline-flex min-h-11 items-center gap-1.5 font-medium text-link">
        <ArrowLeft aria-hidden className="size-4 transition-transform group-hover:-translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:translate-x-0.5" />
        <span className="link-underline">{t("admin.detail.back")}</span>
      </Link>

      <div className="flex flex-wrap items-center gap-4 animate-fade-rise">
        <CategoryIcon icon={category?.icon} size="lg" />
        <div className="me-auto">
          <h1 dir="ltr" className="font-mono text-2xl font-bold sm:text-3xl rtl:text-end">
            {data.reference}
          </h1>
          <p className="text-lg text-text-muted">{format.label(category?.labels)}</p>
        </div>
        <StatusBadge status={data.status} size="md" />
      </div>

      {data.status === "rejected" && (
        <Alert tone="danger" title={t("reportDetail.rejectedTitle")}>
          <span dir="auto">{data.rejection_reason}</span>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="space-y-6 animate-fade-rise">
          <Card className="space-y-5 p-5 sm:p-6">
            <dl className="grid gap-5 sm:grid-cols-2 [&_dt]:text-sm [&_dt]:font-medium">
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
                    className="link-underline inline-flex min-h-11 items-center gap-1 font-medium text-link"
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
            <h2 className="text-lg font-semibold">{t("photos.title")}</h2>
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

          <Card className="p-5 sm:p-6">
            <h2 className="mb-5 text-lg font-semibold">{t("reportDetail.timeline")}</h2>
            <StatusTimeline history={data.status_history} audience="staff" />
          </Card>
        </div>

        <div className="space-y-6 animate-slide-in-end" style={{ animationDelay: "100ms" }}>
          <Card className="border-t-4 border-t-primary p-5 sm:p-6">
            <h2 className="mb-5 text-lg font-semibold">{t("admin.detail.statusTitle")}</h2>
            <StatusActions key={data.status} report={data} />
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="mb-5 text-lg font-semibold">{t("admin.detail.assignmentTitle")}</h2>
            <AssignmentForm key={`${data.category_id}-${data.department_id}-${data.is_public}`} report={data} reference={reference.data} />
          </Card>
        </div>
      </div>
    </div>
  );
}
