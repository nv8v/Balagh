import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { MapPalette } from "./palette";

/**
 * Compact base map over the OpenFreeMap vector tiles (OpenMapTiles schema, no API key).
 * Only what helps place a report is drawn: land, parks, water, roads, buildings and labels.
 */
export const TILEJSON_URL = "https://tiles.openfreemap.org/planet";
export const GLYPHS_URL = "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
export const TILE_ORIGIN = "https://tiles.openfreemap.org";
export const SOURCE = "ofm";

export const FONT_REGULAR = ["Noto Sans Regular"];
export const FONT_BOLD = ["Noto Sans Bold"];

/** Buildings appear and the camera starts to tilt here. */
export const BUILDINGS_ZOOM = 15;
/** Heights in the tiles default to 5 m where OpenStreetMap has no data; drawn at this height. */
export const FALLBACK_HEIGHT = 6;
export const DEFAULT_HEIGHT = 5;

export type Paint = Record<string, unknown>;

const nameKeys: Record<string, string> = { ar: "name:ar", ary: "name:ar", fr: "name:fr", en: "name:en", es: "name:es", de: "name:de", zgh: "name:zgh" };

/** Place and street names in the interface language, falling back to the local name. */
export function labelField(language: string): ExpressionSpecification {
  const key = nameKeys[language] ?? "name:fr";
  return ["coalesce", ["get", key], ["get", "name"]];
}

const majorRoads = ["motorway", "trunk", "primary", "secondary"];
const minorRoads = ["tertiary", "minor", "service", "track"];
const classIn = (classes: string[]): ExpressionSpecification => ["match", ["get", "class"], classes, true, false];
const width = (stops: Array<[number, number]>): ExpressionSpecification => ["interpolate", ["exponential", 1.5], ["zoom"], ...stops.flat()];

/** Measured heights; the 5 m tile default counts as unknown and is lifted to the fallback. */
export const buildingHeight: ExpressionSpecification = [
  "let",
  "height",
  ["coalesce", ["get", "render_height"], DEFAULT_HEIGHT],
  ["case", ["<=", ["var", "height"], DEFAULT_HEIGHT], FALLBACK_HEIGHT, ["var", "height"]],
];
const knownHeight: ExpressionSpecification = [">", ["coalesce", ["get", "render_height"], DEFAULT_HEIGHT], DEFAULT_HEIGHT];

/** Paint values that depend on the palette, re-applied when the theme changes. */
export function basePaint(palette: MapPalette): Record<string, Paint> {
  return {
    background: { "background-color": palette.land },
    park: { "fill-color": palette.park },
    landcover: { "fill-color": palette.park, "fill-opacity": 0.6 },
    water: { "fill-color": palette.water },
    waterway: { "line-color": palette.water },
    "road-casing": { "line-color": palette.roadCasing },
    "road-minor": { "line-color": palette.road },
    "road-major": { "line-color": palette.roadMajor },
    rail: { "line-color": palette.rail },
    building: { "fill-color": palette.building, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, 1] },
    "buildings-3d": { "fill-extrusion-color": ["case", knownHeight, palette.building3d, palette.building3dUnknown] },
    "street-labels": { "text-color": palette.label, "text-halo-color": palette.labelHalo },
    "place-labels": { "text-color": palette.label, "text-halo-color": palette.labelHalo },
  };
}

function layers(palette: MapPalette, language: string): LayerSpecification[] {
  const paint = basePaint(palette);
  const vector = { source: SOURCE } as const;
  return [
    { id: "background", type: "background", paint: paint.background },
    { id: "landcover", type: "fill", ...vector, "source-layer": "landcover", filter: classIn(["grass", "wood"]), paint: paint.landcover },
    { id: "park", type: "fill", ...vector, "source-layer": "park", paint: paint.park },
    { id: "water", type: "fill", ...vector, "source-layer": "water", paint: paint.water },
    { id: "waterway", type: "line", ...vector, "source-layer": "waterway", paint: { ...paint.waterway, "line-width": width([[12, 0.5], [17, 4]]) } },
    {
      id: "road-casing",
      type: "line",
      ...vector,
      "source-layer": "transportation",
      minzoom: 12,
      filter: classIn([...majorRoads, ...minorRoads]),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { ...paint["road-casing"], "line-width": width([[12, 1.5], [14, 4], [17, 16]]) },
    },
    {
      id: "road-minor",
      type: "line",
      ...vector,
      "source-layer": "transportation",
      filter: classIn(minorRoads),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { ...paint["road-minor"], "line-width": width([[12, 0.5], [14, 2.5], [17, 13]]) },
    },
    {
      id: "road-major",
      type: "line",
      ...vector,
      "source-layer": "transportation",
      filter: classIn(majorRoads),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { ...paint["road-major"], "line-width": width([[10, 1], [14, 4], [17, 15]]) },
    },
    {
      id: "rail",
      type: "line",
      ...vector,
      "source-layer": "transportation",
      minzoom: 12,
      filter: classIn(["rail", "transit"]),
      paint: { ...paint.rail, "line-width": 1.5, "line-dasharray": [3, 2] },
    },
    { id: "building", type: "fill", ...vector, "source-layer": "building", minzoom: 13, paint: paint.building },
    {
      id: "buildings-3d",
      type: "fill-extrusion",
      ...vector,
      "source-layer": "building",
      minzoom: BUILDINGS_ZOOM,
      filter: ["!=", ["get", "hide_3d"], true],
      paint: {
        ...paint["buildings-3d"],
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], BUILDINGS_ZOOM, 0, BUILDINGS_ZOOM + 0.6, buildingHeight],
        "fill-extrusion-base": ["interpolate", ["linear"], ["zoom"], BUILDINGS_ZOOM, 0, BUILDINGS_ZOOM + 0.6, ["coalesce", ["get", "render_min_height"], 0]],
        "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], BUILDINGS_ZOOM, 0, BUILDINGS_ZOOM + 0.6, 0.88],
        "fill-extrusion-vertical-gradient": true,
      },
    },
    {
      id: "street-labels",
      type: "symbol",
      ...vector,
      "source-layer": "transportation_name",
      minzoom: 14,
      layout: { "symbol-placement": "line", "text-field": labelField(language), "text-font": FONT_REGULAR, "text-size": 12, "text-max-angle": 30 },
      paint: { ...paint["street-labels"], "text-halo-width": 1.5 },
    },
    {
      id: "place-labels",
      type: "symbol",
      ...vector,
      "source-layer": "place",
      filter: ["match", ["get", "class"], ["city", "town", "suburb", "quarter", "neighbourhood"], true, false],
      layout: {
        "text-field": labelField(language),
        "text-font": FONT_BOLD,
        "text-size": ["match", ["get", "class"], ["city", "town"], 16, 13],
        "text-max-width": 8,
      },
      paint: { ...paint["place-labels"], "text-halo-width": 2 },
    },
  ];
}

export function buildStyle(palette: MapPalette, language: string): StyleSpecification {
  return {
    version: 8,
    glyphs: GLYPHS_URL,
    sources: { [SOURCE]: { type: "vector", url: TILEJSON_URL } },
    layers: layers(palette, language),
  };
}

/** Layers whose labels follow the interface language. */
export const labelLayers = ["street-labels", "place-labels"];
