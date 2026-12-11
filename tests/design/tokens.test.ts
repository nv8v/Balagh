import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/styles/app.css"), "utf8");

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

describe("Aïn Diab palette", () => {
  it("uses the Aïn Diab brand colours", () => {
    expect(brand).toMatchObject({
      "brand-primary": "#e07a5f",
      "brand-secondary": "#3d405b",
      "brand-sand": "#f4f1de",
      "brand-ink": "#1d1e2c",
    });
  });

  it("uses the brand terracotta and slate in dark mode and ink text in light mode", () => {
    expect(resolve(dark, "color-primary")).toBe("#e07a5f");
    expect(resolve(dark, "color-bg")).toBe("#16171f");
    expect(resolve(light, "color-text")).toBe("#1d1e2c");
    expect(resolve(light, "color-band")).toBe("#3d405b");
  });

  it("defines every dark override for an existing light token", () => {
    const missing = Object.keys(darkOverrides).filter((key) => !["elevation-color", "ground-shadow"].includes(key) && !key.startsWith("heat-") && !(key in light));
    expect(missing).toEqual([]);
    const notOverridden = Object.keys(light).filter((key) => key.startsWith("color-") && !(key in darkOverrides));
    expect(notOverridden).toEqual([]);
  });

  it("has no other selectable palettes", () => {
    expect(css).not.toMatch(/data-palette|themes\.css/);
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
