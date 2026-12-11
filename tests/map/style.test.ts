import { expression, validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { pitchForZoom, pixelRatio, PICKER_MAX_PITCH } from "@/features/map/camera";
import type { MapPalette } from "@/features/map/palette";
import { buildingHeight, buildStyle, FALLBACK_HEIGHT, labelField, TILE_ORIGIN } from "@/features/map/style";

let count = 0;
const swatch = () => `#${(++count).toString(16).padStart(2, "0")}0000ff`;
const palette: MapPalette = {
  land: swatch(),
  park: swatch(),
  water: swatch(),
  road: swatch(),
  roadMajor: swatch(),
  roadCasing: swatch(),
  rail: swatch(),
  building: swatch(),
  building3d: swatch(),
  building3dUnknown: swatch(),
  label: swatch(),
  labelHalo: swatch(),
  primary: swatch(),
  onPrimary: swatch(),
  surface: swatch(),
  shadow: swatch(),
  status: { draft: swatch(), submitted: swatch(), under_review: swatch(), accepted: swatch(), in_progress: swatch(), resolved: swatch(), rejected: swatch() },
  heat: [swatch(), swatch(), swatch(), swatch(), swatch()],
  density: { none: swatch(), low: swatch(), mid: swatch(), high: swatch(), peak: swatch() },
};
const allowed = new Set([...Object.values(palette).filter((value) => typeof value === "string"), ...Object.values(palette.status), ...palette.heat, ...Object.values(palette.density)]);

function height(properties: Record<string, unknown>) {
  const parsed = expression.createExpression(buildingHeight, "layers[0].paint.fill-extrusion-height");
  if (parsed.result !== "success") throw new Error("invalid expression");
  return parsed.value.evaluate({ zoom: 16 }, { type: "Polygon", properties } as never);
}

describe("base map style", () => {
  const style = buildStyle(palette, "fr");
  const json = JSON.stringify(style);

  it("is a valid MapLibre style", () => {
    expect(validateStyleMin(style)).toEqual([]);
  });

  it("loads only key-less OpenFreeMap tiles and fonts, with no report data in any request", () => {
    const urls = json.match(/https?:\/\/[^"]+/g) ?? [];
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url.startsWith(TILE_ORIGIN)).toBe(true);
    expect(json).not.toMatch(/key|token|report/i);
  });

  it("uses no colour that is not from the token palette, and no terrain or sky", () => {
    for (const color of json.match(/#[0-9a-f]{3,8}\b/gi) ?? []) expect(allowed.has(color)).toBe(true);
    expect(json).not.toMatch(/rgba?\(|hsla?\(/);
    expect(style.terrain).toBeUndefined();
    expect(style.sky).toBeUndefined();
  });

  it("extrudes buildings from zoom 15 with the 6 m fallback for missing or default heights", () => {
    const buildings = style.layers.find((layer) => layer.id === "buildings-3d");
    expect(buildings).toMatchObject({ type: "fill-extrusion", minzoom: 15, "source-layer": "building" });
    expect(height({})).toBe(FALLBACK_HEIGHT);
    expect(height({ render_height: 5 })).toBe(FALLBACK_HEIGHT);
    expect(height({ render_height: 3 })).toBe(FALLBACK_HEIGHT);
    expect(height({ render_height: 42 })).toBe(42);
  });

  it("labels places in the interface language with the local name as fallback", () => {
    expect(labelField("ary")).toEqual(["coalesce", ["get", "name:ar"], ["get", "name"]]);
    expect(labelField("de")).toEqual(["coalesce", ["get", "name:de"], ["get", "name"]]);
    expect(JSON.stringify(buildStyle(palette, "ar"))).toContain('"name:ar"');
  });
});

describe("camera", () => {
  it("stays flat below zoom 15 and eases to 55° by zoom 16.5", () => {
    expect(pitchForZoom(12)).toBe(0);
    expect(pitchForZoom(15)).toBe(0);
    expect(pitchForZoom(16.5)).toBe(55);
    expect(pitchForZoom(19)).toBe(55);
    const samples = [15, 15.3, 15.6, 15.9, 16.2, 16.5].map((zoom) => pitchForZoom(zoom));
    expect([...samples].sort((a, b) => a - b)).toEqual(samples);
    expect(pitchForZoom(15.75)).toBeCloseTo(27.5, 1);
  });

  it("tilts the location picker less", () => {
    expect(pitchForZoom(17, PICKER_MAX_PITCH)).toBe(40);
  });

  it("caps the device pixel ratio at 2", () => {
    expect(pixelRatio(3)).toBe(2);
    expect(pixelRatio(1)).toBe(1);
    expect(pixelRatio(1.5)).toBe(1.5);
  });
});
