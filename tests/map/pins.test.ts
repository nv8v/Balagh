import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { PIN, pinGeometry, pinImageId, pinStatuses } from "@/features/map/pin-images";
import type { MapPalette } from "@/features/map/palette";
import { buildStyle } from "@/features/map/style";
import { clusterOptions, HEAT_LAYER, HEAT_SOURCE, heatLayer, liftedFilter, pinLayers, REPORTS_SOURCE, reportLayers, reportsSource, toFeatureCollection } from "@/features/map/report-layers";

let count = 0;
const swatch = () => `#${(++count).toString(16).padStart(2, "0")}0000ff`;
const palette: MapPalette = {
  land: swatch(), park: swatch(), water: swatch(), road: swatch(), roadMajor: swatch(), roadCasing: swatch(), rail: swatch(),
  building: swatch(), building3d: swatch(), building3dUnknown: swatch(), label: swatch(), labelHalo: swatch(), primary: swatch(),
  onPrimary: swatch(), surface: swatch(), shadow: swatch(),
  status: { draft: swatch(), submitted: swatch(), under_review: swatch(), accepted: swatch(), in_progress: swatch(), resolved: swatch(), rejected: swatch() },
  heat: [swatch(), swatch(), swatch(), swatch(), swatch()],
  density: { none: swatch(), low: swatch(), mid: swatch(), high: swatch(), peak: swatch() },
};

describe("teardrop pin", () => {
  it("leaves the circular head tangentially and ends in a point below it", () => {
    const { tip, right, left } = pinGeometry();
    const distance = (point: readonly [number, number]) => Math.hypot(point[0] - PIN.centerX, point[1] - PIN.centerY);
    expect(distance(right)).toBeCloseTo(PIN.radius, 6);
    expect(distance(left)).toBeCloseTo(PIN.radius, 6);
    // Tangent: the side from the tip to the tangent point is perpendicular to the radius there.
    const side = [right[0] - tip[0], right[1] - tip[1]];
    const radial = [right[0] - PIN.centerX, right[1] - PIN.centerY];
    expect(side[0]! * radial[0]! + side[1]! * radial[1]!).toBeCloseTo(0, 6);
    expect(tip[1]).toBeGreaterThan(PIN.centerY + PIN.radius);
    expect(tip[1]).toBeLessThan(PIN.height);
    expect(left[0]).toBeLessThan(tip[0]);
    expect(right[0]).toBeGreaterThan(tip[0]);
  });

  it("fits inside its canvas with room for the outline", () => {
    expect(PIN.centerX - PIN.radius).toBeGreaterThan(1.25);
    expect(PIN.centerX + PIN.radius).toBeLessThan(PIN.width - 1.25);
    expect(PIN.tipY).toBeLessThan(PIN.height);
  });

  it("has a plain marker for every status as the fallback while a photo loads", () => {
    expect(pinStatuses.map(pinImageId)).toContain("pin-resolved");
    expect(new Set(pinStatuses).size).toBe(7);
  });
});

describe("report layers", () => {
  const layers = reportLayers(palette);

  it("draws pins as upright symbols anchored at their tip, photo first and status marker as fallback", () => {
    const pins = layers.find((layer) => layer.id === "pins");
    expect(pins?.type).toBe("symbol");
    const layout = (pins as { layout?: Record<string, unknown> } | undefined)?.layout;
    expect(layout?.["icon-anchor"]).toBe("bottom");
    expect(layout?.["icon-pitch-alignment"]).toBe("viewport");
    expect(JSON.stringify(layout?.["icon-image"])).toMatch(/coalesce[\s\S]*photo-[\s\S]*pin-/);
    expect(layers.find((layer) => layer.id === "pin-dot")).toBeUndefined();
    for (const id of pinLayers) expect(layers.some((layer) => layer.id === id)).toBe(true);
  });

  it("enlarges only the hovered and selected pins", () => {
    expect(liftedFilter(["a", "b"])).toEqual(["any", ["==", ["get", "id"], "a"], ["==", ["get", "id"], "b"]]);
    expect(liftedFilter([])).toEqual(["any", ["==", ["get", "id"], ""]]);
  });

  it("is a valid style together with the sources and the density layer", () => {
    const base = buildStyle(palette, "fr");
    const style = {
      ...base,
      sources: {
        ...base.sources,
        [REPORTS_SOURCE]: { ...reportsSource(), data: toFeatureCollection([]) },
        [HEAT_SOURCE]: { type: "geojson" as const, data: toFeatureCollection([]) },
      },
      layers: [...base.layers, heatLayer(palette), ...layers],
    };
    expect(validateStyleMin(style as never)).toEqual([]);
  });

  it("keeps clustering for pins but not for the density layer, which counts every report", () => {
    expect(reportsSource()).toMatchObject({ cluster: true, clusterRadius: clusterOptions.clusterRadius });
    const heat = heatLayer(palette);
    expect(heat).toMatchObject({ id: HEAT_LAYER, type: "heatmap", source: HEAT_SOURCE });
    expect(JSON.stringify(heat)).toContain(palette.density.peak);
  });

  it("sends only the id and the status of a report to the map, never the photo path", () => {
    const [feature] = toFeatureCollection([{ id: "r1", lat: 33.5, lng: -7.6, status: "submitted", thumbnail_path: "reports/r1/secret.webp" } as never]).features;
    expect(feature?.properties).toEqual({ id: "r1", status: "submitted" });
  });
});
