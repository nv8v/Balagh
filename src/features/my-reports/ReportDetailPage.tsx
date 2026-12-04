import { ArrowLeft, Check } from "lucide-react";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router";
import { byId, useReferenceData } from "@/data/reference";
import { useReportDetail } from "@/data/reports";
import { lifecycleSteps } from "@/domain/status";
import { cityView } from "@/features/report-submit/LocationSection";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { PhotoGallery } from "@/features/reports-ui/PhotoGallery";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { StatusTimeline } from "@/features/reports-ui/StatusTimeline";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";
import { Alert } from "@/shared/ui/Alert";
import { Card } from "@/shared/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/States";
import { SuccessMark } from "@/shared/ui/SuccessMark";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));

export default function ReportDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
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
  const department = data.department_id ? byId(reference.data.departments).get(data.department_id) : undefined;
  const reached = lifecycleSteps.indexOf(data.status);

  return (
    <div className="container-page max-w-5xl space-y-6 py-6">
      <Link to="/my-reports" className="group inline-flex min-h-11 items-center gap-1.5 font-medium text-link">
        <ArrowLeft aria-hidden className="size-4 transition-transform group-hover:-translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:translate-x-0.5" />
        <span className="link-underline">{t("reportDetail.back")}</span>
      </Link>

      {params.get("created") === "1" && (
        <Alert tone="success" title={t("reportDetail.createdTitle")} icon={<SuccessMark />} className="items-center">
          {t("reportDetail.createdBody", { reference: data.reference })}
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-4 animate-fade-rise">
        <CategoryIcon icon={category?.icon} size="lg" />
        <div className="me-auto">
          <h1 className="text-3xl font-bold">{format.label(category?.labels)}</h1>
          <p dir="ltr" className="font-mono text-text-muted rtl:text-end">
            {data.reference}
          </p>
        </div>
        <StatusBadge status={data.status} size="md" />
      </div>

      {data.status === "rejected" ? (
        <Alert tone="danger" title={t("reportDetail.rejectedTitle")}>
          <span dir="auto">{data.rejection_reason}</span>
        </Alert>
      ) : (
        <Card className="p-5 sm:p-6">
          <h2 className="sr-only">{t("reportDetail.progress")}</h2>
          <ol className="grid grid-cols-5 gap-1">
            {lifecycleSteps.map((step, index) => (
              <li key={step} className="relative flex flex-col items-center gap-2 text-center">
                {index > 0 && (
                  <span
                    aria-hidden
                    className={cn("absolute end-1/2 top-4 h-0.5 w-full -translate-y-1/2", index <= reached ? "bg-primary" : "bg-border")}
                  />
                )}
                <span
                  className={cn(
                    "relative flex size-8 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors",
                    index < reached && "border-primary bg-primary text-on-primary",
                    index === reached && "border-primary bg-primary text-on-primary shadow-[0_0_0_5px_var(--color-accent)]",
                    index > reached && "border-border-strong bg-surface text-text-muted",
                  )}
                  aria-hidden
                >
                  {index < reached ? <Check className="size-4" /> : index + 1}
                </span>
                <span className={cn("text-xs sm:text-sm", index === reached ? "font-semibold" : "text-text-muted")}>
                  {t(`status.${step}`)}
                  {index === reached && <span className="sr-only"> ({t("reportDetail.current")})</span>}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-5 p-5 animate-fade-rise sm:p-6">
          <h2 className="text-lg font-semibold">{t("reportDetail.details")}</h2>
          <dl className="space-y-4 [&_dt]:text-sm [&_dt]:font-medium">
            <div>
              <dt className="text-text-muted">{t("reportDetail.description")}</dt>
              <dd dir="auto">{data.description}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("reportDetail.location")}</dt>
              <dd>{[format.label(neighborhood?.labels), format.label(arrondissement?.labels), format.label(city?.labels)].filter(Boolean).join(" · ")}</dd>
              {data.address && <dd dir="auto" className="text-text-muted">{data.address}</dd>}
            </div>
            <div>
              <dt className="text-text-muted">{t("reportDetail.department")}</dt>
              <dd>{department ? format.label(department.labels) : t("reportDetail.unassigned")}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("reportDetail.submittedOn")}</dt>
              <dd>{format.dateTime(data.created_at)}</dd>
            </div>
          </dl>
          <h3 className="font-semibold">{t("photos.title")}</h3>
          <PhotoGallery photos={data.report_images} reference={data.reference} />
        </Card>

        <div className="space-y-6 animate-slide-in-end" style={{ animationDelay: "100ms" }}>
          {city && (
            <Suspense fallback={<LoadingState label={t("map.loading")} />}>
              <ReportsMap
                className="h-72"
                label={t("reportDetail.mapLabel")}
                view={{ ...cityView(city), center: [data.lat, data.lng], zoom: 16 }}
                points={[{ id: data.id, lat: data.lat, lng: data.lng, status: data.status }]}
              />
            </Suspense>
          )}
          <Card className="p-5 sm:p-6">
            <h2 className="mb-5 text-lg font-semibold">{t("reportDetail.timeline")}</h2>
            <StatusTimeline history={data.status_history} audience="citizen" />
          </Card>
        </div>
      </div>
    </div>
  );
}
