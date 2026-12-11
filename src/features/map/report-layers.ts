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
/** Every report as a plain point (no clustering) feeding the density layer. */
export const HEAT_SOURCE = "report-heat";
export const HEAT_LAYER = "report-heat";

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

export const pinLayers = ["pin-shadow", "pin-halo", "pins", "pins-lifted"] as const;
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
    [HEAT_LAYER]: {
      "heatmap-color": [
        "interpolate",
        ["linear"],
        ["heatmap-density"],
        0,
        palette.density.none,
        0.1,
        palette.density.low,
        0.35,
        palette.density.mid,
        0.6,
        palette.density.high,
        0.85,
        palette.density.peak,
      ],
    },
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

/** The photo of the report when it has loaded, otherwise the plain marker of its status. */
const pinImage: ExpressionSpecification = ["coalesce", ["image", ["concat", "photo-", ["get", "id"]]], ["image", ["concat", "pin-", ["get", "status"]]]];

const pinLayout = {
  "icon-image": pinImage,
  "icon-anchor": "bottom",
  "icon-allow-overlap": true,
  "icon-ignore-placement": true,
  "icon-pitch-alignment": "viewport",
  "icon-rotation-alignment": "viewport",
  // Pins further south are nearer to a tilted camera and draw on top.
  "symbol-z-order": "viewport-y",
} as const;

/** Layout properties cannot read feature-state, so the hovered and selected pins are picked by id. */
export function liftedFilter(ids: readonly string[]): ExpressionSpecification {
  return ["any", ...(ids.length ? ids : [""]).map((id): ExpressionSpecification => ["==", ["get", "id"], id])];
}

/** Enlarges the hovered and the selected pin. */
export function liftPins(map: MapLibreMap, ids: readonly string[]) {
  if (map.getLayer("pins-lifted")) map.setFilter("pins-lifted", ["all", isPin, liftedFilter(ids)]);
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
        "circle-radius": ["case", active, 6, 9],
        "circle-blur": 0.8,
        "circle-opacity": ["case", active, 1, 0.7],
      },
    },
    {
      id: "pin-halo",
      type: "circle",
      ...source,
      filter: isPin,
      paint: { ...paint["pin-halo"], "circle-radius": 28, "circle-opacity": ["case", active, 0.28, 0], "circle-translate": [0, -34], "circle-translate-anchor": "viewport" },
    },
    {
      id: "pins",
      type: "symbol",
      ...source,
      filter: isPin,
      layout: pinLayout,
      paint: { "icon-opacity": 1, "icon-translate": [0, 0] },
    },
    {
      id: "pins-lifted",
      type: "symbol",
      ...source,
      filter: ["all", isPin, liftedFilter([])],
      layout: { ...pinLayout, "icon-size": 1.2 },
    },
  ];
}

/** Newly shown pins drop into place: 300 ms, skipped entirely under reduced motion. */
export function entrance(map: MapLibreMap, reduced: boolean) {
  if (reduced || !map.getLayer("pins")) return;
  map.setPaintProperty("pins", "icon-translate-transition", { duration: 0, delay: 0 });
  map.setPaintProperty("pins", "icon-translate", [0, -18]);
  map.setPaintProperty("pins", "icon-opacity-transition", { duration: 0, delay: 0 });
  map.setPaintProperty("pins", "icon-opacity", 0);
  requestAnimationFrame(() => {
    if (!map.getLayer("pins")) return;
    map.setPaintProperty("pins", "icon-translate-transition", { duration: 320, delay: 0 });
    map.setPaintProperty("pins", "icon-translate", [0, 0]);
    map.setPaintProperty("pins", "icon-opacity-transition", { duration: 220, delay: 0 });
    map.setPaintProperty("pins", "icon-opacity", 1);
  });
}

/**
 * Report density, like a thermometer: quiet streets stay clear, a few reports glow green, more turn
 * yellow and orange, and the busiest places red. It fades out when the map is close enough to see pins.
 */
export function heatLayer(palette: MapPalette): LayerSpecification {
  return {
    id: HEAT_LAYER,
    type: "heatmap",
    source: HEAT_SOURCE,
    layout: { visibility: "none" },
    paint: {
      ...reportPaint(palette)[HEAT_LAYER],
      "heatmap-weight": 1,
      "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 13, 0.6, 16, 0.42],
      "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 10, 16, 13, 30, 16, 64, 18, 100],
      "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 15, 0.95, 17.5, 0.3],
    },
  };
}
