import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { Labels } from "@/data/database.types";
import { byId, defaultCity, useReferenceData } from "@/data/reference";
import { useReportStats, useStaffMapReports, type ReportStats } from "@/data/reports";
import { reportStatuses } from "@/domain/status";
import { ReportPopup } from "@/features/map/ReportPopup";
import { cityView } from "@/features/report-submit/LocationSection";
import { useFormat } from "@/i18n/formatting";
import { buttonClasses } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Input } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/States";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));

function BarList({ title, rows }: { title: string; rows: Array<{ key: string; label: string; value: number }> }) {
  const { t } = useTranslation();
  const format = useFormat();
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <Card className="p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-text-muted">{t("admin.stats.noData")}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.key} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{row.label}</span>
                <span className="font-semibold tabular-nums">{format.number(row.value)}</span>
              </div>
              <div aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(row.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function toRows(counts: Record<string, number>, label: (key: string) => string) {
  return Object.entries(counts)
    .map(([key, value]) => ({ key, label: label(key), value }))
    .sort((a, b) => b.value - a.value);
}

function DailyChart({ stats }: { stats: ReportStats }) {
  const { t } = useTranslation();
  const format = useFormat();
  const max = Math.max(1, ...stats.by_day.map((day) => day.count));
  return (
    <Card className="p-5">
      <h2 className="mb-4 font-semibold">{t("admin.stats.overTime")}</h2>
      {stats.by_day.length === 0 ? (
        <p className="text-sm text-text-muted">{t("admin.stats.noData")}</p>
      ) : (
        <>
          <div aria-hidden className="flex h-40 items-end gap-1 overflow-x-auto">
            {stats.by_day.map((day) => (
              <div key={day.day} className="flex min-w-6 flex-1 flex-col items-center justify-end gap-1">
                <div className="w-full rounded-t bg-secondary" style={{ height: `${(day.count / max) * 100}%` }} />
              </div>
            ))}
          </div>
          <table className="sr-only">
            <caption>{t("admin.stats.overTime")}</caption>
            <tbody>
              {stats.by_day.map((day) => (
                <tr key={day.day}>
                  <th scope="row">{format.day(day.day)}</th>
                  <td>{day.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 flex justify-between text-xs text-text-muted">
            <span>{format.day(stats.by_day[0]!.day)}</span>
            <span>{format.day(stats.by_day.at(-1)!.day)}</span>
          </div>
        </>
      )}
    </Card>
  );
}

export default function AdminStatsPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const [range, setRange] = useState<{ from?: string; to?: string }>({});
  const reference = useReferenceData();
  const stats = useReportStats(range);
  const mapReports = useStaffMapReports();
  const city = defaultCity(reference.data);
  const mapById = byId(mapReports.data ?? []);
  const categories = byId(reference.data?.categories ?? []);
  const departments = byId(reference.data?.departments ?? []);
  const arrondissements = byId(reference.data?.arrondissements ?? []);
  const label = (map: Map<string, { labels: Labels }>, key: string) => format.label(map.get(key)?.labels) || t("reportDetail.unassigned");

  const data = stats.data;
  const open = data ? ["submitted", "under_review", "accepted", "in_progress"].reduce((sum, key) => sum + (data.by_status[key] ?? 0), 0) : 0;

  return (
    <div className="container-page space-y-6 pb-10">
      <PageHeader
        title={t("admin.stats.title")}
        description={t("admin.stats.subtitle")}
        actions={
          <Link to="/admin/reports" className={buttonClasses()}>
            {t("nav.manageReports")}
          </Link>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card">
        <label className="space-y-1">
          <span className="text-sm font-medium">{t("filters.from")}</span>
          <Input type="date" value={range.from ?? ""} onChange={(event) => setRange((r) => ({ ...r, from: event.target.value || undefined }))} />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">{t("filters.to")}</span>
          <Input type="date" value={range.to ?? ""} onChange={(event) => setRange((r) => ({ ...r, to: event.target.value || undefined }))} />
        </label>
      </div>

      {(stats.isPending || reference.isPending) && <LoadingState />}
      {stats.isError && <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />}

      {data && data.total === 0 && <EmptyState title={t("admin.stats.emptyTitle")} body={t("admin.stats.emptyBody")} />}

      {data && data.total > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { key: "total", value: data.total },
              { key: "open", value: open },
              { key: "resolved", value: data.by_status.resolved ?? 0 },
              { key: "rejected", value: data.by_status.rejected ?? 0 },
            ].map((kpi) => (
              <Card key={kpi.key} className="flex flex-col-reverse gap-1 p-4">
                <dt className="text-sm text-text-muted">{t(`admin.stats.kpi_${kpi.key}`)}</dt>
                <dd className="text-3xl font-bold text-primary">{format.number(kpi.value)}</dd>
              </Card>
            ))}
          </dl>
          <div className="grid gap-4 lg:grid-cols-2">
            <BarList
              title={t("admin.stats.byStatus")}
              rows={reportStatuses.filter((s) => data.by_status[s]).map((s) => ({ key: s, label: t(`status.${s}`), value: data.by_status[s] ?? 0 }))}
            />
            <BarList title={t("admin.stats.byCategory")} rows={toRows(data.by_category, (key) => label(categories, key))} />
            <BarList title={t("admin.stats.byDepartment")} rows={toRows(data.by_department, (key) => label(departments, key))} />
            <BarList title={t("admin.stats.byArrondissement")} rows={toRows(data.by_arrondissement, (key) => label(arrondissements, key))} />
          </div>
          <DailyChart stats={data} />
        </>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t("admin.stats.map")}</h2>
        {mapReports.isError && <ErrorState error={mapReports.error} onRetry={() => void mapReports.refetch()} />}
        {city && (
          <Suspense fallback={<LoadingState label={t("map.loading")} />}>
            <ReportsMap
              className="h-[28rem]"
              view={cityView(city)}
              label={t("admin.stats.map")}
              points={mapReports.data ?? []}
              renderPopup={(point) => {
                const report = mapById.get(point.id);
                return report ? (
                  <div className="space-y-2">
                    <ReportPopup reference={report.reference} status={report.status} createdAt={report.created_at} categoryLabels={categories.get(report.category_id)?.labels} />
                    <Link to={`/admin/reports/${report.id}`} className="text-sm font-medium">
                      {t("admin.stats.openReport")}
                    </Link>
                  </div>
                ) : null;
              }}
            />
          </Suspense>
        )}
      </section>
    </div>
  );
}
