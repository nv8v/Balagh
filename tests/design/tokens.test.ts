import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { palettes as themePalettes } from "@/theme/theme";
import { generateThemesCss, palettes as generatedPalettes, styles } from "../../scripts/generate-themes";

const css = readFileSync(join(process.cwd(), "src/styles/app.css"), "utf8");
const themesCss = readFileSync(join(process.cwd(), "src/styles/themes.css"), "utf8");

function paletteBlock(selector: string): Record<string, string> {
  const start = themesCss.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Palette block not found: ${selector}`);
  const body = themesCss.slice(themesCss.indexOf("{", start) + 1, themesCss.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

function block(start: string): Record<string, string> {
  const index = css.indexOf(start);
  if (index === -1) throw new Error(`Block not found: ${start}`);
  const body = css.slice(css.indexOf("{", index) + 1, css.indexOf("}", index));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

const brand = block(":root {\n  --brand-primary");
const light = block("@theme {");
const darkOverrides = block('[data-theme="dark"] {');
const dark = { ...light, ...darkOverrides };

function resolve(tokens: Record<string, string>, name: string): string {
  const value = tokens[name] ?? brand[name];
  if (!value) throw new Error(`Unknown token --${name}`);
  const ref = value.match(/^var\(--([\w-]+)\)$/);
  return ref ? resolve(tokens, ref[1]!) : value.toLowerCase();
}

function luminance(hex: string): number {
  const [r, g, b] = hex
    .slice(1)
    .match(/.{2}/g)!
    .map((pair) => parseInt(pair, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const statuses = ["submitted", "under-review", "accepted", "in-progress", "resolved", "rejected"];

/** [foreground, background] pairs used for body text. */
export const textPairs: Array<[string, string]> = [
  ["color-text", "color-bg"],
  ["color-text", "color-surface"],
  ["color-text", "color-surface-muted"],
  ["color-text-muted", "color-bg"],
  ["color-text-muted", "color-surface"],
  ["color-text-muted", "color-surface-muted"],
  ["color-on-primary", "color-primary"],
  ["color-on-primary", "color-primary-hover"],
  ["color-on-accent", "color-accent"],
  ["color-primary", "color-surface"],
  ["color-link", "color-bg"],
  ["color-link", "color-surface"],
  ["color-success", "color-success-bg"],
  ["color-warning", "color-warning-bg"],
  ["color-danger", "color-danger-bg"],
  ["color-info", "color-info-bg"],
  ["color-on-band", "color-band"],
  ["color-on-band-muted", "color-band"],
  ["color-band-accent", "color-band"],
  ...statuses.map((s): [string, string] => [`color-status-${s}`, `color-status-${s}-bg`]),
];

/** Non-text UI that must stay distinguishable (WCAG 1.4.11): borders, focus rings, map markers on the surface. */
export const uiPairs: Array<[string, string]> = [
  ["color-border-strong", "color-surface"],
  ["color-border-strong", "color-bg"],
  ["color-focus", "color-surface"],
  ["color-focus", "color-bg"],
  ["color-secondary", "color-surface"],
  ...statuses.map((s): [string, string] => [`color-status-${s}`, "color-surface"]),
];

describe("Atlantic Civic palette", () => {
  it("uses the specified brand colours", () => {
    expect(brand).toMatchObject({
      "brand-primary": "#087e8b",
      "brand-secondary": "#13a6a0",
      "brand-mint": "#d9f0eb",
      "brand-sand": "#f2e8d5",
      "brand-navy": "#172b3a",
    });
  });

  it("keeps brand primary and navy for the light theme's main roles", () => {
    expect(resolve(light, "color-primary")).toBe("#087e8b");
    expect(resolve(light, "color-text")).toBe("#172b3a");
  });

  it("defines every dark override for an existing light token", () => {
    const missing = Object.keys(darkOverrides).filter((key) => key !== "elevation-color" && !(key in light));
    expect(missing).toEqual([]);
    const notOverridden = Object.keys(light).filter((key) => key.startsWith("color-") && !(key in darkOverrides));
    expect(notOverridden).toEqual([]);
  });
});

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s theme contrast", (_name, tokens) => {
  it.each(textPairs)("text --%s on --%s ≥ 4.5:1", (fg, bg) => {
    expect(contrast(resolve(tokens, fg), resolve(tokens, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiPairs)("UI --%s against --%s ≥ 3:1", (fg, bg) => {
    expect(contrast(resolve(tokens, fg), resolve(tokens, bg))).toBeGreaterThanOrEqual(3);
  });
});

describe("selectable palettes", () => {
  it("themes.css is up to date with scripts/generate-themes.ts", () => {
    expect(themesCss).toBe(generateThemesCss());
  });

  it("offer every palette listed in src/theme with Atlantic Civic as the default", () => {
    expect(themePalettes[0]).toBe("atlantic");
    expect(generatedPalettes.map((p) => p.id)).toEqual(themePalettes.slice(1));
  });

  it("give every palette a complete style: radius scale, fonts, label style, shadows and band pattern", () => {
    for (const { id, style } of generatedPalettes) {
      expect(paletteBlock(`html[data-palette="${id}"]`), id).toEqual(styles[style]);
    }
    const keys = Object.keys(styles.civic).sort();
    for (const style of Object.values(styles)) expect(Object.keys(style).sort()).toEqual(keys);
    const used = new Set(generatedPalettes.map((p) => p.style));
    expect([...used].sort()).toEqual(Object.keys(styles).sort());
  });

  it("only override palette tokens, never the shared status colours", () => {
    for (const { id } of generatedPalettes) {
      const keys = Object.keys(paletteBlock(`:root[data-palette="${id}"]`));
      expect(keys.filter((key) => /status|success|warning|danger|info/.test(key)), id).toEqual([]);
    }
  });

  describe.each(generatedPalettes.map((p) => p.id))("%s", (id) => {
    const paletteLight = { ...light, ...paletteBlock(`:root[data-palette="${id}"]`) };
    const paletteDark = { ...dark, ...paletteBlock(`:root[data-palette="${id}"][data-theme="dark"]`) };

    it("defines the same tokens in light and dark", () => {
      expect(Object.keys(paletteBlock(`:root[data-palette="${id}"][data-theme="dark"]`)).sort()).toEqual(
        Object.keys(paletteBlock(`:root[data-palette="${id}"]`)).sort(),
      );
    });

    it.each([
      ["light", paletteLight],
      ["dark", paletteDark],
    ] as const)("%s mode meets WCAG AA for text and UI", (_mode, tokens) => {
      for (const [fg, bg] of textPairs) expect(contrast(resolve(tokens, fg), resolve(tokens, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      for (const [fg, bg] of uiPairs) expect(contrast(resolve(tokens, fg), resolve(tokens, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    });
  });
});
