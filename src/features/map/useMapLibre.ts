import { LngLatBounds, Map as MapLibreMap, type EaseToOptions } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "./maplibre-setup";
import { MIN_ZOOM, pitchForZoom, pixelRatio, prefersReducedMotion, supportsWebGL } from "./camera";
import { readPalette, type MapPalette } from "./palette";
import type { MapView } from "./ReportsMap";
import { basePaint, buildStyle, labelField, labelLayers, type Paint } from "./style";

export interface MapEngine {
  /** Callback ref for the element the canvas is drawn into. */
  attach: (element: HTMLDivElement | null) => void;
  map: MapLibreMap | null;
  /** Colours of the theme currently applied; changes when the theme does. */
  palette: MapPalette | null;
  /** No WebGL, or the graphics context was lost: show the fallback instead of the map. */
  failed: boolean;
  /** Buildings and the zoom-driven tilt. */
  tilt: boolean;
  setTilt: (on: boolean) => void;
  /** Holds the camera at this pitch whatever the zoom (hotspot columns); null restores the zoom rule. */
  holdPitch: (pitch: number | null) => void;
  maxPitch: number;
}

interface Options {
  view: MapView;
  label: string;
  maxPitch: number;
}

export const toLngLat = (point: { lat: number; lng: number }): [number, number] => [point.lng, point.lat];

/** Applies paint values to the layers that exist, skipping the others. */
export function applyPaint(map: MapLibreMap, paints: Record<string, Paint>) {
  for (const [layer, paint] of Object.entries(paints)) {
    if (!map.getLayer(layer)) continue;
    for (const [property, value] of Object.entries(paint)) map.setPaintProperty(layer, property as never, value as never);
  }
}

/** Camera move that respects reduced motion: instant when the user asked for less movement. */
export function moveCamera(map: MapLibreMap, options: EaseToOptions, kind: "fly" | "ease" = "ease") {
  if (prefersReducedMotion()) map.easeTo({ ...options, duration: 0 });
  else if (kind === "fly") map.flyTo({ ...options, speed: 1.4, curve: 1.3, essential: false });
  else map.easeTo({ ...options, duration: 450 });
}

/**
 * Creates one MapLibre map for the component's lifetime and removes it on unmount. Camera state
 * stays inside MapLibre and refs, so panning or zooming never re-renders React.
 */
export function useMapLibre({ view, label, maxPitch }: Options): MapEngine {
  const { i18n } = useTranslation();
  const [element, attach] = useState<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const tiltRef = useRef(true);
  const heldPitch = useRef<number | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [palette, setPalette] = useState<MapPalette | null>(null);
  const [failed, setFailed] = useState(() => !supportsWebGL());
  const [tilt, setTiltState] = useState(true);
  const initial = useRef({ view, label, language: i18n.language });

  useEffect(() => {
    if (!element || failed) return;
    const { view: start, label: title, language } = initial.current;
    const startPalette = readPalette();
    const instance = new MapLibreMap({
      container: element,
      style: buildStyle(startPalette, language),
      center: [start.center[1], start.center[0]],
      zoom: start.zoom,
      pitch: pitchForZoom(start.zoom, maxPitch),
      minZoom: MIN_ZOOM,
      maxZoom: 19,
      maxPitch,
      maxBounds: new LngLatBounds(toLngLat({ lat: start.bounds[0][0], lng: start.bounds[0][1] }), toLngLat({ lat: start.bounds[1][0], lng: start.bounds[1][1] })),
      pixelRatio: pixelRatio(),
      attributionControl: false,
      fadeDuration: prefersReducedMotion() ? 0 : 200,
      locale: { "Map.Title": title },
      // Zooming sets the tilt from the zoom level; tilting by hand without zooming is respected.
      transformCameraUpdate: (next) => {
        const current = mapRef.current;
        if (!tiltRef.current) return next.pitch === 0 ? {} : { pitch: 0 };
        if (heldPitch.current !== null) return {};
        if (!current || Math.abs(next.zoom - current.getZoom()) < 1e-6) return {};
        return { pitch: pitchForZoom(next.zoom, maxPitch) };
      },
    });
    mapRef.current = instance;
    instance.on("load", () => {
      setPalette(startPalette);
      setMap(instance);
    });
    instance.on("webglcontextlost", () => setFailed(true));
    instance.on("error", (event) => {
      if (import.meta.env.DEV) console.warn(event.error);
    });
    return () => {
      mapRef.current = null;
      setMap(null);
      instance.remove();
    };
  }, [element, failed, maxPitch]);

  useEffect(() => {
    if (!map) return;
    const repaint = () => {
      const next = readPalette();
      applyPaint(map, basePaint(next));
      setPalette(next);
    };
    const observer = new MutationObserver(repaint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    if (!map) return;
    for (const layer of labelLayers) if (map.getLayer(layer)) map.setLayoutProperty(layer, "text-field", labelField(i18n.language));
  }, [map, i18n.language]);

  const setTilt = useCallback(
    (on: boolean) => {
      tiltRef.current = on;
      setTiltState(on);
      if (!map) return;
      if (map.getLayer("buildings-3d")) map.setLayoutProperty("buildings-3d", "visibility", on ? "visible" : "none");
      moveCamera(map, { pitch: on ? (heldPitch.current ?? pitchForZoom(map.getZoom(), maxPitch)) : 0 });
    },
    [map, maxPitch],
  );

  const holdPitch = useCallback(
    (pitch: number | null) => {
      heldPitch.current = pitch;
      if (!map) return;
      const target = pitch ?? pitchForZoom(map.getZoom(), maxPitch);
      moveCamera(map, { pitch: tiltRef.current ? target : 0 });
    },
    [map, maxPitch],
  );

  return { attach, map, palette, failed, tilt, setTilt, holdPitch, maxPitch };
}
