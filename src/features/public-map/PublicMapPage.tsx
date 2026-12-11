import { CalendarDays, List, MousePointerClick, ShieldCheck, X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ReportStatus } from "@/data/database.types";
import { byId, defaultCity, useReferenceData } from "@/data/reference";
import { signedUrlMap, usePublicReports } from "@/data/reports";
import { reportStatuses } from "@/domain/status";
import { ReportPopup } from "@/features/map/ReportPopup";
import { cityView } from "@/features/map/cityView";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Select } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, LoadingState } from "@/shared/ui/States";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));
const publicStatuses = reportStatuses.filter((status) => status !== "rejected");
const LIST_PAGE = 30;

export default function PublicMapPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const reference = useReferenceData();
  const city = defaultCity(reference.data);
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<ReportStatus | "">("");
  const [selectedId, setSelectedId] = useState<string>();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const mapArea = useRef<HTMLDivElement>(null);
  // Where focus goes back when the panel closes: the list entry that opened it, or the map.
  const returnFocus = useRef<HTMLElement | null>(null);
  const [listLength, setListLength] = useState(LIST_PAGE);
  const reports = usePublicReports({ cityId: city?.id, categoryId: categoryId || undefined, status: status || undefined });
  const categories = byId(reference.data?.categories ?? []);
  const reportsById = byId(reports.data ?? []);
  const selected = selectedId ? reportsById.get(selectedId) : undefined;

  useEffect(() => {
    if (selectedId) panelHeading.current?.focus();
  }, [selectedId]);

  function closePanel() {
    setSelectedId(undefined);
    const target = returnFocus.current ?? mapArea.current?.querySelector<HTMLElement>(".maplibregl-canvas");
    requestAnimationFrame(() => target?.focus());
  }

  if (reference.isPending) return <LoadingState />;
  if (reference.isError) return <div className="container-page py-10"><ErrorState error={reference.error} onRetry={() => void reference.refetch()} /></div>;
  if (!city) return null;

  return (
    <div className="container-page space-y-5 pb-10">
      <PageHeader eyebrow={format.label(city.labels)} title={t("publicMap.title")} description={t("publicMap.subtitle", { city: format.label(city.labels) })} />

      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <label className="space-y-1.5">
          <span className="text-sm font-semibold">{t("filters.category")}</span>
          <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">{t("filters.all")}</option>
            {reference.data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {format.label(category.labels)}
              </option>
            ))}
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-semibold">{t("filters.status")}</span>
          <Select value={status} onChange={(event) => setStatus(event.target.value as ReportStatus | "")}>
            <option value="">{t("filters.all")}</option>
            {publicStatuses.map((value) => (
              <option key={value} value={value}>
                {t(`status.${value}`)}
              </option>
            ))}
          </Select>
        </label>
        <p aria-live="polite" className="flex min-h-12 items-center rounded-xl bg-surface-muted px-4 font-semibold sm:col-span-2 lg:col-span-1">
          {reports.isSuccess ? t("publicMap.count", { count: reports.data.length }) : t("common.loading")}
        </p>
      </div>

      <ul className="flex flex-wrap gap-2" aria-label={t("publicMap.legend")}>
        {publicStatuses.map((value) => (
          <li key={value}>
            <StatusBadge status={value} />
          </li>
        ))}
      </ul>

      {reports.isError && <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />}
      {reports.isSuccess && reports.data.length === 0 && <Alert tone="info">{t("publicMap.empty")}</Alert>}

      <div ref={mapArea} className="relative">
        <Suspense fallback={<LoadingState label={t("map.loading")} />}>
          <ReportsMap
            className="h-[65vh] min-h-96 md:h-[72vh]"
            view={cityView(city)}
            label={t("publicMap.mapLabel")}
            points={reports.data ?? []}
            resolvePhotos={signedUrlMap}
            density
            selectedId={selected?.id}
            onSelect={(point) => {
              returnFocus.current = null;
              setSelectedId(point.id);
            }}
            fallback={<p>{t("publicMap.listHint")}</p>}
          />
        </Suspense>

        {selected && (
          <aside
            key={selected.id}
            aria-labelledby="map-panel-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") closePanel();
            }}
            className="absolute inset-x-3 bottom-8 z-[1000] max-h-[70%] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-pop animate-slide-up md:inset-x-auto md:end-3 md:top-3 md:bottom-9 md:max-h-none md:w-80 md:animate-slide-in-end"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="map-panel-title" ref={panelHeading} tabIndex={-1} className="eyebrow focus:outline-none">
                {t("publicMap.panelLabel")}
              </h2>
              <button
                type="button"
                onClick={closePanel}
                className="-me-2 inline-flex size-11 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
              >
                <X aria-hidden className="size-5" />
                <span className="sr-only">{t("common.close")}</span>
              </button>
            </div>
            <ReportPopup
              className="w-full"
              reference={selected.reference}
              status={selected.status}
              createdAt={selected.created_at}
              categoryLabels={categories.get(selected.category_id)?.labels}
              thumbnailPath={selected.thumbnail_path}
            />
          </aside>
        )}
      </div>

      {reports.isSuccess && reports.data.length > 0 && (
        <section aria-labelledby="map-list-title" className="space-y-3">
          <div className="space-y-1">
            <h2 id="map-list-title" className="flex items-center gap-2 text-lg font-semibold">
              <List aria-hidden className="size-5 text-primary" />
              {t("publicMap.listTitle")}
            </h2>
            <p className="text-sm text-text-muted">{t("publicMap.listHint")}</p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {reports.data.slice(0, listLength).map((report) => (
              <li key={report.id}>
                <button
                  type="button"
                  aria-current={report.id === selectedId ? "true" : undefined}
                  onClick={(event) => {
                    returnFocus.current = event.currentTarget;
                    setSelectedId(report.id);
                  }}
                  className={cn(
                    "press flex min-h-11 w-full flex-col items-start gap-2 rounded-xl border border-border bg-surface p-3 text-start transition-colors hover:border-border-strong",
                    report.id === selectedId && "border-primary bg-accent",
                  )}
                >
                  <span className="font-semibold">{format.label(categories.get(report.category_id)?.labels)}</span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
                    <StatusBadge status={report.status} />
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays aria-hidden className="size-4" />
                      <time dateTime={report.created_at}>{format.date(report.created_at)}</time>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {reports.data.length > listLength && (
            <Button variant="secondary" onClick={() => setListLength((length) => length + LIST_PAGE)}>
              {t("publicMap.showMore")}
            </Button>
          )}
        </section>
      )}

      <div className="grid gap-3 text-text-muted sm:grid-cols-2">
        <p className="flex items-start gap-2">
          <MousePointerClick aria-hidden className="mt-1 size-4 shrink-0 text-primary" />
          {t("publicMap.selectHint")}
        </p>
        <p className="flex items-start gap-2">
          <ShieldCheck aria-hidden className="mt-1 size-4 shrink-0 text-primary" />
          {t("publicMap.privacy")}
        </p>
      </div>
    </div>
  );
}
