import type { LatLngExpression, Map as LeafletMap } from "leaflet";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { AttributionControl, Circle, MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/domain/geo";
import { getLanguage } from "@/i18n/languages";
import { TILE_ATTRIBUTION, TILE_URL, controlCorner, statusIcon } from "./leaflet-setup";
import type { MapView } from "./ReportsMap";

interface Props {
  view: MapView;
  value: LatLng | null;
  /** Radius in metres of the GPS fix behind `value`; null once the pin was placed by hand. */
  accuracy?: number | null;
  /** Changes when `value` comes from outside the map (GPS), so the map flies to it. */
  recenterKey?: number;
  onChange: (value: LatLng) => void;
  /** Receives the map so keyboard users can drop the pin at the map centre from outside the map. */
  onReady?: (map: LeafletMap) => void;
  label: string;
}

function ClickToPlace({ onChange }: { onChange: (value: LatLng) => void }) {
  useMapEvents({ click: (event) => onChange({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}

/**
 * Centres on the pin when the map opens with one (returning to the step) and whenever a GPS fix
 * arrives; pins placed on the map only pan it if they end up out of view.
 */
function FollowValue({ value, recenterKey }: { value: LatLng | null; recenterKey: number }) {
  const map = useMap();
  const centredFor = useRef<number | null>(value ? null : recenterKey);
  useEffect(() => {
    if (!value) return;
    const target: [number, number] = [value.lat, value.lng];
    if (centredFor.current !== recenterKey) {
      centredFor.current = recenterKey;
      map.setView(target, Math.max(map.getZoom(), 16));
    } else if (!map.getBounds().contains(target)) {
      map.panTo(target);
    }
  }, [map, value, recenterKey]);
  return null;
}

function ExposeMap({ onReady }: { onReady?: (map: LeafletMap) => void }) {
  const map = useMap();
  useEffect(() => onReady?.(map), [map, onReady]);
  return null;
}

export default function LocationPicker({ view, value, accuracy = null, recenterKey = 0, onChange, onReady, label }: Props) {
  const { i18n } = useTranslation();
  const dir = getLanguage(i18n.language).dir;
  const position: LatLngExpression | null = value ? [value.lat, value.lng] : null;

  return (
    <div dir="ltr" className="h-72 overflow-hidden rounded-2xl border border-border-strong sm:h-96">
      <MapContainer
        center={view.center}
        zoom={view.zoom}
        minZoom={10}
        maxBounds={view.bounds}
        maxBoundsViscosity={0.8}
        zoomControl={false}
        attributionControl={false}
        keyboard
        className="h-full w-full"
        aria-label={label}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <ZoomControl position={controlCorner(dir, "top")} />
        <AttributionControl position={controlCorner(dir, "bottom")} prefix={false} />
        <ClickToPlace onChange={onChange} />
        <FollowValue value={value} recenterKey={recenterKey} />
        <ExposeMap onReady={onReady} />
        {position && accuracy !== null && accuracy > 0 && (
          <Circle center={position} radius={accuracy} interactive={false} pathOptions={{ className: "balagh-accuracy" }} />
        )}
        {position && (
          <Marker
            position={position}
            draggable
            keyboard
            icon={statusIcon("draft")}
            eventHandlers={{
              dragend: (event) => {
                const latLng = (event.target as { getLatLng: () => { lat: number; lng: number } }).getLatLng();
                onChange({ lat: latLng.lat, lng: latLng.lng });
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
