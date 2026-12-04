import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import type { ReportStatus } from "@/data/database.types";
import { byId, useReferenceData } from "@/data/reference";
import { ADMIN_PAGE_SIZE, useAdminReports, type AdminReportFilters } from "@/data/reports";
import { reportStatuses } from "@/domain/status";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { useFormat } from "@/i18n/formatting";
import { Button, buttonClasses } from "@/shared/ui/Button";
import { Input, Select } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/States";

const filterKeys = ["status", "category", "department", "arrondissement", "from", "to", "q"] as const;

function readFilters(params: URLSearchParams): AdminReportFilters {
  const status = params.get("status");
  return {
    status: (reportStatuses as readonly string[]).includes(status ?? "") ? (status as ReportStatus) : undefined,
    categoryId: params.get("category") || undefined,
    departmentId: params.get("department") || undefined,
    arrondissementId: params.get("arrondissement") || undefined,
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
    search: params.get("q") || undefined,
  };
}

export default function AdminReportsPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const filters = readFilters(params);
  const reference = useReferenceData();
  const reports = useAdminReports(filters, page);
  const categories = byId(reference.data?.categories ?? []);
  const departments = byId(reference.data?.departments ?? []);
  const arrondissements = byId(reference.data?.arrondissements ?? []);
  const totalPages = Math.max(1, Math.ceil((reports.data?.total ?? 0) / ADMIN_PAGE_SIZE));

  function applyFilters(form: HTMLFormElement) {
    const data = new FormData(form);
    const next = new URLSearchParams();
    for (const key of filterKeys) {
      const value = String(data.get(key) ?? "").trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }

  function goTo(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(nextPage));
    setParams(next);
  }

  return (
    <div className="container-page space-y-5 pb-10">
      <PageHeader title={t("admin.reports.title")} description={t("admin.reports.subtitle")} />

      <form
        key={params.toString()}
        onSubmit={(event) => {
          event.preventDefault();
          applyFilters(event.currentTarget);
        }}
        className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
      >
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <SlidersHorizontal aria-hidden className="size-5 text-primary" />
          {t("filters.title")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("filters.search")}</span>
            <Input name="q" type="search" defaultValue={filters.search} placeholder={t("filters.searchPlaceholder")} dir="ltr" />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("filters.status")}</span>
            <Select name="status" defaultValue={filters.status ?? ""}>
              <option value="">{t("filters.all")}</option>
              {reportStatuses.map((status) => (
                <option key={status} value={status}>
                  {t(`status.${status}`)}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("filters.category")}</span>
            <Select name="category" defaultValue={filters.categoryId ?? ""}>
              <option value="">{t("filters.all")}</option>
              {reference.data?.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {format.label(category.labels)}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("filters.department")}</span>
            <Select name="department" defaultValue={filters.departmentId ?? ""}>
              <option value="">{t("filters.all")}</option>
              {reference.data?.departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {format.label(department.labels)}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("geo.arrondissement")}</span>
            <Select name="arrondissement" defaultValue={filters.arrondissementId ?? ""}>
              <option value="">{t("filters.all")}</option>
              {reference.data?.arrondissements.map((a) => (
                <option key={a.id} value={a.id}>
                  {format.label(a.labels)}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("filters.from")}</span>
            <Input name="from" type="date" defaultValue={filters.from} />
          </label>
          <label className="space-y-1">
            <span className="text-sm font-medium">{t("filters.to")}</span>
            <Input name="to" type="date" defaultValue={filters.to} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm">
            {t("filters.apply")}
          </Button>
          <Link to="/admin/reports" className={buttonClasses({ variant: "ghost", size: "sm" })}>
            {t("filters.reset")}
          </Link>
        </div>
      </form>

      <p aria-live="polite" className="font-medium">
        {reports.isSuccess ? t("admin.reports.count", { count: reports.data.total }) : null}
      </p>

      {reports.isPending && <LoadingState />}
      {reports.isError && <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />}
      {reports.isSuccess && reports.data.items.length === 0 && <EmptyState title={t("admin.reports.emptyTitle")} body={t("admin.reports.emptyBody")} />}

      {reports.isSuccess && reports.data.items.length > 0 && (
        <div className="max-h-[70vh] overflow-auto rounded-2xl border border-border bg-surface shadow-card animate-fade-rise">
          <table className="w-full min-w-[48rem]">
            <caption className="sr-only">{t("admin.reports.title")}</caption>
            <thead className="sticky top-0 z-10 bg-surface-muted text-sm text-text-muted">
              <tr>
                {["reference", "category", "arrondissement", "department", "status", "date"].map((column) => (
                  <th key={column} scope="col" className="border-b border-border px-4 py-3.5 text-start font-semibold whitespace-nowrap">
                    {t(`admin.reports.col_${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reports.data.items.map((report) => (
                <tr key={report.id} className="transition-colors hover:bg-accent/40">
                  <td className="px-4 py-3.5">
                    <Link to={`/admin/reports/${report.id}`} dir="ltr" className="link-underline font-mono font-semibold text-link">
                      {report.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 font-medium">{format.label(categories.get(report.category_id)?.labels)}</td>
                  <td className="px-4 py-3.5 text-text-muted">{format.label(arrondissements.get(report.arrondissement_id)?.labels)}</td>
                  <td className="px-4 py-3.5 text-text-muted">
                    {report.department_id ? format.label(departments.get(report.department_id)?.labels) : t("reportDetail.unassigned")}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={report.status} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-text-muted">{format.date(report.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reports.isSuccess && reports.data.total > ADMIN_PAGE_SIZE && (
        <nav aria-label={t("pagination.label")} className="flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => goTo(page - 1)}>
            <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t("pagination.previous")}
          </Button>
          <p className="text-sm text-text-muted">{t("pagination.status", { page: format.number(page), total: format.number(totalPages) })}</p>
          <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => goTo(page + 1)}>
            {t("pagination.next")}
            <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </Button>
        </nav>
      )}
    </div>
  );
}
