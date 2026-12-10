import type { FeatureCollection, Point } from "geojson";
import type { ExpressionSpecification, GeoJSONSourceSpecification, LayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import type { MapPalette } from "./palette";
import { FONT_BOLD, type Paint } from "./style";

/**
 * Report pins and clusters drawn by WebGL from one GeoJSON source. Hover and selection use
 * feature-state, so highlighting a pin never rebuilds the data or re-renders React.
 */
export const REPORTS_SOURCE = "reports";
export const HOTSPOTS_SOURCE = "hotspots";

export const clusterOptions = { cluster: true, clusterRadius: 50, clusterMaxZoom: 16 } as const;

export interface PinFeatureProperties {
  id: string;
  status: string;
}

export function reportsSource(): GeoJSONSourceSpecification {
  return { type: "geojson", data: emptyCollection, promoteId: "id", ...clusterOptions };
}

const emptyCollection: FeatureCollection = { type: "FeatureCollection", features: [] };

/** Only the id and status travel with a pin; nothing else about the report reaches the map. */
export function toFeatureCollection(points: ReadonlyArray<{ id: string; lat: number; lng: number; status: string }>): FeatureCollection<Point, PinFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: points.map((point) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [point.lng, point.lat] },
      properties: { id: point.id, status: point.status },
    })),
  };
}

const isCluster: ExpressionSpecification = ["has", "point_count"];
const isPin: ExpressionSpecification = ["!", ["has", "point_count"]];
const active: ExpressionSpecification = ["any", ["boolean", ["feature-state", "hover"], false], ["boolean", ["feature-state", "selected"], false]];

export const pinLayers = ["pin-shadow", "pin-halo", "pins", "pin-dot"] as const;
export const clusterLayers = ["clusters", "cluster-count"] as const;

function statusColor(palette: MapPalette): ExpressionSpecification {
  const { draft, ...statuses } = palette.status;
  return ["match", ["get", "status"], ...Object.entries(statuses).flat(), draft] as unknown as ExpressionSpecification;
}

export function reportPaint(palette: MapPalette): Record<string, Paint> {
  const color = statusColor(palette);
  return {
    clusters: { "circle-color": palette.primary, "circle-stroke-color": palette.primary },
    "cluster-count": { "text-color": palette.onPrimary },
    "pin-shadow": { "circle-color": palette.shadow },
    "pin-halo": { "circle-color": color },
    pins: { "circle-color": color, "circle-stroke-color": palette.surface },
    "pin-dot": { "circle-color": palette.surface },
    hotspots: {
      "fill-extrusion-color": ["step", ["get", "level"], palette.heat[0], 1, palette.heat[1], 2, palette.heat[2], 3, palette.heat[3], 4, palette.heat[4]],
    },
  };
}

/** Staff hotspot columns: height and colour grow with the number of reports in each hexagon. */
export function hotspotLayer(palette: MapPalette): LayerSpecification {
  return {
    id: "hotspots",
    type: "fill-extrusion",
    source: HOTSPOTS_SOURCE,
    layout: { visibility: "none" },
    paint: {
      ...reportPaint(palette).hotspots,
      "fill-extrusion-height": ["get", "height"],
      "fill-extrusion-opacity": 0.9,
      "fill-extrusion-vertical-gradient": true,
    },
  };
}

/** Pins stand upright towards the camera; their shadow lies flat on the ground and tightens when a pin lifts. */
export function reportLayers(palette: MapPalette): LayerSpecification[] {
  const paint = reportPaint(palette);
  const source = { source: REPORTS_SOURCE } as const;
  return [
    {
      id: "clusters",
      type: "circle",
      ...source,
      filter: isCluster,
      paint: {
        ...paint.clusters,
        "circle-radius": ["step", ["get", "point_count"], 13, 10, 17, 50, 21],
        "circle-stroke-width": 5,
        "circle-stroke-opacity": 0.3,
      },
    },
    {
      id: "cluster-count",
      type: "symbol",
      ...source,
      filter: isCluster,
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-font": FONT_BOLD,
        "text-size": 14,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: paint["cluster-count"],
    },
    {
      id: "pin-shadow",
      type: "circle",
      ...source,
      filter: isPin,
      paint: {
        ...paint["pin-shadow"],
        "circle-pitch-alignment": "map",
        "circle-radius": ["case", active, 7, 10],
        "circle-blur": 0.8,
        "circle-opacity": ["case", active, 1, 0.7],
      },
    },
    {
      id: "pin-halo",
      type: "circle",
      ...source,
      filter: isPin,
      paint: { ...paint["pin-halo"], "circle-radius": 22, "circle-opacity": ["case", active, 0.25, 0], "circle-translate": [0, -6], "circle-translate-anchor": "viewport" },
    },
    {
      id: "pins",
      type: "circle",
      ...source,
      filter: isPin,
      paint: {
        ...paint.pins,
        "circle-radius": ["case", active, 14, 11.5],
        "circle-stroke-width": 3,
        "circle-translate": [0, -6],
        "circle-translate-anchor": "viewport",
      },
    },
    {
      id: "pin-dot",
      type: "circle",
      ...source,
      filter: isPin,
      paint: { ...paint["pin-dot"], "circle-radius": ["case", active, 4.5, 3.5], "circle-translate": [0, -6], "circle-translate-anchor": "viewport" },
    },
  ];
}

const entranceLayers = ["pins", "pin-dot", "pin-halo"] as const;

/** Newly shown pins drop into place: 300 ms, skipped entirely under reduced motion. */
export function entrance(map: MapLibreMap, reduced: boolean) {
  if (reduced) return;
  for (const layer of entranceLayers) {
    if (!map.getLayer(layer)) return;
    map.setPaintProperty(layer, "circle-translate-transition", { duration: 0, delay: 0 });
    map.setPaintProperty(layer, "circle-translate", [0, -18]);
  }
  for (const layer of ["pins", "pin-dot"] as const) {
    map.setPaintProperty(layer, "circle-opacity-transition", { duration: 0, delay: 0 });
    map.setPaintProperty(layer, "circle-opacity", 0);
    map.setPaintProperty(layer, "circle-stroke-opacity-transition", { duration: 0, delay: 0 });
    map.setPaintProperty(layer, "circle-stroke-opacity", 0);
  }
  requestAnimationFrame(() => {
    if (!map.getLayer("pins")) return;
    for (const layer of entranceLayers) {
      map.setPaintProperty(layer, "circle-translate-transition", { duration: 320, delay: 0 });
      map.setPaintProperty(layer, "circle-translate", [0, -6]);
    }
    for (const layer of ["pins", "pin-dot"] as const) {
      map.setPaintProperty(layer, "circle-opacity-transition", { duration: 220, delay: 0 });
      map.setPaintProperty(layer, "circle-opacity", 1);
      map.setPaintProperty(layer, "circle-stroke-opacity-transition", { duration: 220, delay: 0 });
      map.setPaintProperty(layer, "circle-stroke-opacity", 1);
    }
  });
}
