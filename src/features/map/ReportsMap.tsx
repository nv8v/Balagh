import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AttributionControl, MapContainer, Marker, Popup, TileLayer, ZoomControl } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import type { ReportStatus } from "@/data/database.types";
import { getLanguage } from "@/i18n/languages";
import { TILE_ATTRIBUTION, TILE_URL, clusterIcon, controlCorner, statusIcon } from "./leaflet-setup";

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
  renderPopup?: (point: T) => ReactNode;
  /** Called when a pin is activated (click, tap or Enter). Use instead of renderPopup to show details in a side panel. */
  onSelect?: (point: T) => void;
  selectedId?: string;
  label: string;
  className?: string;
}

export default function ReportsMap<T extends MapPoint>({ view, points, renderPopup, onSelect, selectedId, label, className }: Props<T>) {
  const { i18n } = useTranslation();
  const dir = getLanguage(i18n.language).dir;

  return (
    // Leaflet positions tiles in LTR; controls and popup content are mirrored explicitly.
    <div dir="ltr" className={className}>
      <MapContainer
        center={view.center}
        zoom={view.zoom}
        minZoom={10}
        maxBounds={view.bounds}
        maxBoundsViscosity={0.8}
        zoomControl={false}
        attributionControl={false}
        keyboard
        className="h-full w-full rounded-2xl border border-border shadow-card"
        aria-label={label}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <ZoomControl position={controlCorner(dir, "top")} />
        <AttributionControl position={controlCorner(dir, "bottom")} prefix={false} />
        <MarkerClusterGroup chunkedLoading iconCreateFunction={clusterIcon} showCoverageOnHover={false}>
          {points.map((point) => (
            <Marker
              key={point.id}
              position={[point.lat, point.lng]}
              icon={statusIcon(point.status, point.id === selectedId)}
              keyboard
              eventHandlers={onSelect ? { click: () => onSelect(point) } : undefined}
            >
              {renderPopup && (
                <Popup>
                  <div dir={dir}>{renderPopup(point)}</div>
                </Popup>
              )}
            </Marker>
          ))}
        </MarkerClusterGroup>
      </MapContainer>
    </div>
  );
}
