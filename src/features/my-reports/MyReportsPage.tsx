import { ChevronRight, FilePlus2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { byId, useReferenceData } from "@/data/reference";
import { useMyReports, useSignedUrls } from "@/data/reports";
import { useAuth } from "@/features/auth/AuthProvider";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { useFormat } from "@/i18n/formatting";
import { ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/States";

export default function MyReportsPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const { session } = useAuth();
  const reference = useReferenceData();
  const reports = useMyReports(session?.user.id);
  const thumbnails = (reports.data ?? [])
    .map((report) => [...report.report_images].sort((a, b) => a.position - b.position)[0]?.storage_path)
    .filter((path): path is string => Boolean(path));
  const urls = useSignedUrls(thumbnails);
  const categories = byId(reference.data?.categories ?? []);
  const arrondissements = byId(reference.data?.arrondissements ?? []);

  return (
    <div className="container-page max-w-3xl pb-10">
      <PageHeader
        title={t("myReports.title")}
        description={t("myReports.subtitle")}
        actions={
          <ButtonLink to="/report">
            <FilePlus2 aria-hidden className="size-5" />
            {t("nav.report")}
          </ButtonLink>
        }
      />
      {(reports.isPending || reference.isPending) && <LoadingState />}
      {reports.isError && <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />}
      {reports.isSuccess && reports.data.length === 0 && (
        <EmptyState title={t("myReports.emptyTitle")} body={t("myReports.emptyBody")} action={<ButtonLink to="/report">{t("nav.report")}</ButtonLink>} />
      )}
      {reports.isSuccess && reports.data.length > 0 && (
        <ul className="space-y-3">
          {reports.data.map((report) => {
            const category = categories.get(report.category_id);
            const firstPath = [...report.report_images].sort((a, b) => a.position - b.position)[0]?.storage_path;
            const thumbnail = firstPath ? urls.data?.get(firstPath) : undefined;
            return (
              <li key={report.id}>
                <Link
                  to={`/my-reports/${report.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card hover:border-border-strong"
                >
                  {thumbnail ? (
                    <img src={thumbnail} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <CategoryIcon icon={category?.icon} className="size-16" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{format.label(category?.labels)}</p>
                      <StatusBadge status={report.status} />
                    </div>
                    <p className="text-sm text-text-muted">
                      {format.label(arrondissements.get(report.arrondissement_id)?.labels)} · <time dateTime={report.created_at}>{format.date(report.created_at)}</time>
                    </p>
                    <p dir="ltr" className="font-mono text-sm text-text-muted rtl:text-end">
                      {report.reference}
                    </p>
                  </div>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-text-muted rtl:-scale-x-100" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
