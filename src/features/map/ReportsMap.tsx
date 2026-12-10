import type { GeoJSONSource, MapLayerMouseEvent } from "maplibre-gl";
import { X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ReportStatus } from "@/data/database.types";
import { getLanguage } from "@/i18n/languages";
import { FOCUS_ZOOM, MAX_PITCH, pitchForZoom, prefersReducedMotion } from "./camera";
import { emptyFeatures } from "./geometry";
import { MapFrame } from "./MapFrame";
import { readPalette } from "./palette";
import { hexGrid } from "./hexbin";
import { clusterLayers, entrance, HOTSPOTS_SOURCE, hotspotLayer, pinLayers, REPORTS_SOURCE, reportLayers, reportPaint, reportsSource, toFeatureCollection } from "./report-layers";
import { applyPaint, moveCamera, toLngLat, useMapLibre } from "./useMapLibre";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  status: ReportStatus;
}

export interface MapView {
  center: [number, number];
  zoom: number;
  bounds: [[number, number], [number, number]];
}

interface Props<T extends MapPoint> {
  view: MapView;
  points: readonly T[];
  /** Details shown in a panel over the map when a pin is selected. */
  renderPopup?: (point: T) => ReactNode;
  /** Called when a pin is activated (click or tap). Use instead of renderPopup to show details in a side panel. */
  onSelect?: (point: T) => void;
  selectedId?: string;
  label: string;
  className?: string;
  /** Shown instead of the map on devices without WebGL. */
  fallback?: ReactNode;
  /** "hotspots" replaces the pins with 3D hexagon columns counting reports (staff statistics). */
  mode?: "pins" | "hotspots";
}

const HOTSPOT_PITCH = 50;

/** Where the selected pin lands so the details panel does not cover it. */
function panelOffset(width: number, height: number, rtl: boolean): [number, number] {
  if (matchMedia("(min-width: 768px)").matches) return [Math.min(170, width / 4) * (rtl ? 1 : -1), 0];
  return [0, -height * 0.2];
}

export default function ReportsMap<T extends MapPoint>({ view, points, renderPopup, onSelect, selectedId, label, className, fallback, mode = "pins" }: Props<T>) {
  const { t, i18n } = useTranslation();
  const rtl = getLanguage(i18n.language).dir === "rtl";
  const engine = useMapLibre({ view, label, maxPitch: MAX_PITCH });
  const { map, palette, tilt, holdPitch } = engine;
  const [popupId, setPopupId] = useState<string>();
  const activeId = selectedId ?? popupId;
  const [originLat, originLng] = view.center;
  const popupPoint = renderPopup && popupId ? points.find((point) => point.id === popupId) : undefined;
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!map || map.getSource(REPORTS_SOURCE)) return;
    const startPalette = readPalette();
    map.addSource(HOTSPOTS_SOURCE, { type: "geojson", data: emptyFeatures });
    map.addLayer(hotspotLayer(startPalette));
    map.addSource(REPORTS_SOURCE, reportsSource());
    for (const layer of reportLayers(startPalette)) map.addLayer(layer);
  }, [map]);

  useEffect(() => {
    if (!map) return;
    const hotspots = mode === "hotspots";
    for (const layer of [...pinLayers, ...clusterLayers]) map.setLayoutProperty(layer, "visibility", hotspots ? "none" : "visible");
    map.setLayoutProperty("hotspots", "visibility", hotspots ? "visible" : "none");
    holdPitch(hotspots ? HOTSPOT_PITCH : null);
  }, [map, mode, holdPitch]);

  useEffect(() => {
    if (mode !== "hotspots") return;
    void map?.getSource<GeoJSONSource>(HOTSPOTS_SOURCE)?.setData(hexGrid(points, { lat: originLat, lng: originLng }));
  }, [map, mode, points, originLat, originLng]);

  useEffect(() => {
    if (map && palette) applyPaint(map, reportPaint(palette));
  }, [map, palette]);

  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>(REPORTS_SOURCE);
    if (!map || !source) return;
    void source.setData(toFeatureCollection(points));
    entrance(map, prefersReducedMotion());
  }, [map, points]);

  const activate = useEffectEvent((id: string) => {
    const point = points.find((candidate) => candidate.id === id);
    if (!point) return;
    onSelect?.(point);
    if (renderPopup) setPopupId(id);
  });

  const focusOn = useEffectEvent((id: string) => {
    const point = points.find((candidate) => candidate.id === id);
    if (!map || !point) return;
    const zoom = Math.max(map.getZoom(), FOCUS_ZOOM);
    const { width, height } = map.getContainer().getBoundingClientRect();
    const offset = onSelect || renderPopup ? panelOffset(width, height, rtl) : ([0, 0] as [number, number]);
    moveCamera(map, { center: toLngLat(point), zoom, pitch: tilt ? pitchForZoom(zoom) : 0, offset }, "fly");
  });

  useEffect(() => {
    if (!map) return;
    let hovered: string | number | undefined;
    const setHover = (id: string | number | undefined) => {
      if (hovered !== undefined) map.setFeatureState({ source: REPORTS_SOURCE, id: hovered }, { hover: false });
      hovered = id;
      if (id !== undefined) map.setFeatureState({ source: REPORTS_SOURCE, id }, { hover: true });
      map.getCanvas().style.cursor = id === undefined ? "" : "pointer";
    };
    const onPinMove = (event: MapLayerMouseEvent) => setHover(event.features?.[0]?.id);
    const onPinLeave = () => setHover(undefined);
    const onPinClick = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id as string | undefined;
      if (id) activate(id);
    };
    const onClusterClick = async (event: MapLayerMouseEvent) => {
      const feature = event.features?.[0];
      const source = map.getSource<GeoJSONSource>(REPORTS_SOURCE);
      if (!feature || !source || feature.geometry.type !== "Point") return;
      const zoom = await source.getClusterExpansionZoom(feature.properties.cluster_id as number);
      moveCamera(map, { center: feature.geometry.coordinates as [number, number], zoom: Math.min(zoom, 18) });
    };
    const onClusterEnter = () => (map.getCanvas().style.cursor = "pointer");
    const onClusterLeave = () => (map.getCanvas().style.cursor = "");
    const onClusterActivate = (event: MapLayerMouseEvent) => void onClusterClick(event);
    map.on("mousemove", "pins", onPinMove);
    map.on("mouseleave", "pins", onPinLeave);
    map.on("click", "pins", onPinClick);
    map.on("click", "clusters", onClusterActivate);
    map.on("mouseenter", "clusters", onClusterEnter);
    map.on("mouseleave", "clusters", onClusterLeave);
    return () => {
      map.off("mousemove", "pins", onPinMove);
      map.off("mouseleave", "pins", onPinLeave);
      map.off("click", "pins", onPinClick);
      map.off("click", "clusters", onClusterActivate);
      map.off("mouseenter", "clusters", onClusterEnter);
      map.off("mouseleave", "clusters", onClusterLeave);
    };
  }, [map]);

  useEffect(() => {
    if (!map || !activeId) return;
    map.setFeatureState({ source: REPORTS_SOURCE, id: activeId }, { selected: true });
    focusOn(activeId);
    return () => {
      if (map.getSource(REPORTS_SOURCE)) map.setFeatureState({ source: REPORTS_SOURCE, id: activeId }, { selected: false });
    };
  }, [map, activeId]);

  useEffect(() => {
    if (popupPoint) panel.current?.focus();
  }, [popupPoint]);

  const closePopup = () => {
    setPopupId(undefined);
    map?.getCanvas().focus();
  };

  return (
    <MapFrame engine={engine} className={className} fallback={fallback}>
      {renderPopup && popupPoint && (
        <aside
          ref={panel}
          tabIndex={-1}
          aria-label={t("publicMap.panelLabel")}
          onKeyDown={(event) => {
            if (event.key === "Escape") closePopup();
          }}
          className="pointer-events-auto absolute inset-x-3 bottom-8 max-h-[70%] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-pop animate-slide-up focus:outline-none md:inset-x-auto md:end-3 md:top-3 md:bottom-9 md:max-h-none md:w-80 md:animate-slide-in-end"
        >
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={closePopup}
              className="-me-2 -mt-2 inline-flex size-11 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
            >
              <X aria-hidden className="size-5" />
              <span className="sr-only">{t("common.close")}</span>
            </button>
          </div>
          {renderPopup(popupPoint)}
        </aside>
      )}
    </MapFrame>
  );
}
