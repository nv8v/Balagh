import type { LatLngExpression, Map as LeafletMap } from "leaflet";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { AttributionControl, MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import type { LatLng } from "@/domain/geo";
import { getLanguage } from "@/i18n/languages";
import { TILE_ATTRIBUTION, TILE_URL, controlCorner, statusIcon } from "./leaflet-setup";
import type { MapView } from "./ReportsMap";

interface Props {
  view: MapView;
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  /** Receives the map so keyboard users can drop the pin at the map centre from outside the map. */
  onReady?: (map: LeafletMap) => void;
  label: string;
}

function ClickToPlace({ onChange }: { onChange: (value: LatLng) => void }) {
  useMapEvents({ click: (event) => onChange({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}

function FollowValue({ value }: { value: LatLng | null }) {
  const map = useMap();
  const previous = useRef<LatLng | null>(null);
  useEffect(() => {
    if (value && (value.lat !== previous.current?.lat || value.lng !== previous.current?.lng)) {
      if (!map.getBounds().contains([value.lat, value.lng])) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 16));
    }
    previous.current = value;
  }, [map, value]);
  return null;
}

function ExposeMap({ onReady }: { onReady?: (map: LeafletMap) => void }) {
  const map = useMap();
  useEffect(() => onReady?.(map), [map, onReady]);
  return null;
}

export default function LocationPicker({ view, value, onChange, onReady, label }: Props) {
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
        <FollowValue value={value} />
        <ExposeMap onReady={onReady} />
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
