import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatColor, mapTokens, mix, paletteFrom, parseColor, type Rgba } from "@/features/map/palette";
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync(join(process.cwd(), "src/styles/app.css"), "utf8");

function declarations(body: string): Record<string, string> {
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

function blockAfter(start: string): Record<string, string> {
  const index = css.indexOf(start);
  if (index === -1) throw new Error(`Block not found: ${start}`);
  return declarations(css.slice(css.indexOf("{", index) + 1, css.indexOf("}", index)));
}

const rootBlocks = [...css.matchAll(/^:root \{([^}]*)\}/gm)].map((m) => declarations(m[1]!));
const light = Object.assign({}, ...rootBlocks, blockAfter("@theme {")) as Record<string, string>;
const dark = { ...light, ...blockAfter('[data-theme="dark"] {') };

function reader(tokens: Record<string, string>) {
  const resolve = (name: string): string => {
    const value = tokens[name];
    if (!value) throw new Error(`Unknown token ${name}`);
    const ref = /^var\((--[\w-]+)\)$/.exec(value);
    return ref ? resolve(ref[1]!) : value;
  };
  return (name: string): Rgba => {
    const parsed = parseColor(resolve(name));
    if (!parsed) throw new Error(`Unparseable ${name}`);
    return parsed;
  };
}

const opaque = (color: string) => color.slice(0, 7);

describe("map palette", () => {
  it("parses every colour syntax the tokens use", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("#1d1e2c5c")).toEqual({ r: 29, g: 30, b: 44, a: 0.361 });
    expect(parseColor("rgb(29 30 44 / 0.36)")).toEqual({ r: 29, g: 30, b: 44, a: 0.36 });
    expect(parseColor("rgba(0, 0, 0, 0.5)")).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColor("color-mix(in srgb, red, blue)")).toBeNull();
    expect(formatColor({ r: 160, g: 90, b: 76, a: 1 })).toBe("#a05a4cff");
    expect(formatColor(mix({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }, 0.5))).toBe("#808080ff");
  });

  it("reads only tokens defined for both the light and the dark theme", () => {
    for (const token of mapTokens) {
      expect(light[token], token).toBeDefined();
      expect(dark[token], token).toBeDefined();
    }
  });

  for (const [theme, tokens] of [["light", light], ["dark", dark]] as const) {
    describe(`Aïn Diab ${theme}`, () => {
      const palette = paletteFrom(reader(tokens));

      it("derives every colour from tokens", () => {
        const values = [...Object.values(palette).filter((value) => typeof value === "string"), ...Object.values(palette.status), ...palette.heat, ...Object.values(palette.density)];
        for (const value of values) expect(value).toMatch(/^#[0-9a-f]{8}$/);
        expect(palette.primary).toBe(formatColor(reader(tokens)("--color-primary")));
      });

      it("builds the report-density ramp from green through yellow and orange to red, fading in from nothing", () => {
        const { none, low, mid, high, peak } = palette.density;
        const [lowRgb, midRgb, highRgb, peakRgb] = [low, mid, high, peak].map((value) => parseColor(value)!) as [Rgba, Rgba, Rgba, Rgba];
        expect(parseColor(none)!.a).toBe(0);
        expect(lowRgb.g).toBeGreaterThan(lowRgb.r);
        expect(midRgb.r).toBeGreaterThan(200);
        expect(midRgb.g).toBeGreaterThan(150);
        expect(highRgb.r).toBeGreaterThan(highRgb.g);
        expect(highRgb.g).toBeGreaterThan(highRgb.b);
        expect(peakRgb.r).toBeGreaterThan(peakRgb.g + 60);
        expect(new Set([low, mid, high, peak]).size).toBe(4);
      });

      it("keeps every status pin distinguishable from the land, roads and buildings (3:1)", () => {
        for (const [status, color] of Object.entries(palette.status)) {
          for (const ground of [palette.land, palette.road, palette.building3d]) {
            expect(contrast(opaque(color), opaque(ground)), `${status} on ${ground}`).toBeGreaterThanOrEqual(3);
          }
        }
      });

      it("keeps cluster counts readable (4.5:1) and labels legible on the land (4.5:1)", () => {
        expect(contrast(opaque(palette.onPrimary), opaque(palette.primary))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(opaque(palette.label), opaque(palette.land))).toBeGreaterThanOrEqual(4.5);
      });
    });
  }

  it("changes with the theme", () => {
    expect(paletteFrom(reader(light)).land).not.toBe(paletteFrom(reader(dark)).land);
  });
});
