import { Marker, type GeoJSONSource, type Map as MapLibreMap, type MapMouseEvent } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { LatLng } from "@/domain/geo";
import { PICKER_MAX_PITCH, pitchForZoom } from "./camera";
import { circlePolygon, emptyFeatures } from "./geometry";
import { MapFrame } from "./MapFrame";
import { readPalette, type MapPalette } from "./palette";
import type { MapView } from "./ReportsMap";
import { applyPaint, moveCamera, toLngLat, useMapLibre } from "./useMapLibre";

interface Props {
  view: MapView;
  value: LatLng | null;
  /** Radius in metres of the GPS fix behind `value`; null once the pin was placed by hand. */
  accuracy?: number | null;
  /** Changes when `value` comes from outside the map (GPS), so the map flies to it. */
  recenterKey?: number;
  onChange: (value: LatLng) => void;
  /** Receives the map so keyboard users can drop the pin at the map centre from outside the map. */
  onReady?: (map: MapLibreMap) => void;
  label: string;
}

const ACCURACY = "accuracy";

const accuracyPaint = (palette: MapPalette) => ({
  "accuracy-fill": { "fill-color": palette.primary },
  "accuracy-line": { "line-color": palette.primary },
});

/** Pin head plus a ground shadow that stays put while the head lifts during a drag. */
function pinElement() {
  const element = document.createElement("div");
  element.className = "picker-pin";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML =
    '<span class="picker-pin__shadow"></span><span class="picker-pin__head balagh-marker balagh-marker--draft"><span class="balagh-marker__dot"></span></span>';
  return element;
}

export default function LocationPicker({ view, value, accuracy = null, recenterKey = 0, onChange, onReady, label }: Props) {
  const { t } = useTranslation();
  const engine = useMapLibre({ view, label, maxPitch: PICKER_MAX_PITCH });
  const { map, palette, tilt } = engine;
  const marker = useRef<Marker | null>(null);
  const centredFor = useRef<number | null>(value ? null : recenterKey);
  const place = useEffectEvent((point: LatLng) => onChange(point));

  useEffect(() => {
    if (map) onReady?.(map);
  }, [map, onReady]);

  useEffect(() => {
    if (!map) return;
    const onClick = (event: MapMouseEvent) => place({ lat: event.lngLat.lat, lng: event.lngLat.lng });
    map.on("click", onClick);
    if (!map.getSource(ACCURACY)) {
      const paint = accuracyPaint(readPalette());
      map.addSource(ACCURACY, { type: "geojson", data: emptyFeatures });
      map.addLayer({ id: "accuracy-fill", type: "fill", source: ACCURACY, paint: { ...paint["accuracy-fill"], "fill-opacity": 0.12 } });
      map.addLayer({ id: "accuracy-line", type: "line", source: ACCURACY, paint: { ...paint["accuracy-line"], "line-width": 1.5 } });
    }
    return () => {
      map.off("click", onClick);
      marker.current?.remove();
      marker.current = null;
    };
  }, [map]);

  useEffect(() => {
    if (map && palette) applyPaint(map, accuracyPaint(palette));
  }, [map, palette]);

  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>(ACCURACY);
    if (!source) return;
    void source.setData(value && accuracy !== null && accuracy > 0 ? circlePolygon(value, accuracy) : emptyFeatures);
  }, [map, value, accuracy]);

  useEffect(() => {
    if (!map) return;
    if (!value) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (marker.current) {
      marker.current.setLngLat(toLngLat(value));
      return;
    }
    const created = new Marker({ element: pinElement(), draggable: true, anchor: "center" }).setLngLat(toLngLat(value)).addTo(map);
    created.on("dragstart", () => created.getElement().classList.add("is-dragging"));
    created.on("dragend", () => {
      created.getElement().classList.remove("is-dragging");
      const lngLat = created.getLngLat();
      place({ lat: lngLat.lat, lng: lngLat.lng });
    });
    marker.current = created;
  }, [map, value]);

  // Centres on the pin when the map opens with one (returning to the step) and whenever a GPS fix
  // arrives; pins placed on the map only pan it if they end up out of view.
  useEffect(() => {
    if (!map || !value) return;
    const target = toLngLat(value);
    if (centredFor.current !== recenterKey) {
      const first = centredFor.current === null;
      centredFor.current = recenterKey;
      const zoom = Math.max(map.getZoom(), 16);
      const camera = { center: target, zoom, pitch: tilt ? pitchForZoom(zoom, PICKER_MAX_PITCH) : 0 };
      if (first) map.jumpTo(camera);
      else moveCamera(map, camera, "fly");
    } else if (!map.getBounds().contains(target)) {
      moveCamera(map, { center: target });
    }
  }, [map, value, recenterKey, tilt]);

  return <MapFrame engine={engine} className="h-72 sm:h-96" frameClassName="rounded-2xl border border-border-strong" fallback={<p>{t("map.unavailablePicker")}</p>} />;
}
