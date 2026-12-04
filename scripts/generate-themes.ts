/**
 * Generates src/styles/themes.css from the Balagh palettes.
 *
 * A theme is a palette (brand colours by role) plus a style (shape, type and depth).
 * The generator derives every semantic colour token (surfaces, text, primary, accent,
 * borders, the dark "band" used by the hero and footer…) for light and dark mode and
 * nudges colours darker or lighter until they meet WCAG AA. Status colours are shared
 * by all palettes and are not generated here.
 *
 * Run with: npx tsx scripts/generate-themes.ts
 * The default theme (Atlantic Civic, "civic" style) lives in app.css and is not generated.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export type StyleId = "civic" | "soft" | "poster" | "editorial" | "technical";

interface Palette {
  id: string;
  style: StyleId;
  /** Brand colour behind the hero, the final call to action and the footer. */
  band: "primary" | "secondary" | "ink";
  /** Main action colour (buttons, links, focus). */
  primary: string;
  /** Supporting colour (charts, highlights). */
  secondary: string;
  /** Tinted surface (cards on muted backgrounds, chips). */
  paper: string;
  /** Page background. Defaults to a lighter mix of paper. */
  bg?: string;
  /** Text colour and base of the dark theme. */
  ink: string;
  /** Overrides for dark mode. */
  dark?: { primary?: string; secondary?: string; surface?: string; bg?: string };
}

export const palettes: Palette[] = [
  { id: "casablanca", style: "technical", band: "primary", primary: "#164e8a", secondary: "#318ce7", paper: "#dcedfa", bg: "#f5f5f0", ink: "#172033", dark: { primary: "#318ce7" } },
  { id: "corniche", style: "soft", band: "ink", primary: "#0e6b8a", secondary: "#f4a261", paper: "#f6e7d4", bg: "#fffdf8", ink: "#123044", dark: { primary: "#f4a261" } },
  { id: "hassan", style: "editorial", band: "primary", primary: "#1c4e80", secondary: "#c6a15b", paper: "#e8d7b0", bg: "#f7f4ef", ink: "#1a2330", dark: { primary: "#c6a15b" } },
  { id: "medina", style: "poster", band: "primary", primary: "#c45c26", secondary: "#2f5d50", paper: "#f3e6d4", ink: "#2a211c" },
  { id: "habous", style: "editorial", band: "primary", primary: "#0e6b4f", secondary: "#1f4b99", paper: "#f6f1e7", ink: "#1e2a24", dark: { primary: "#c9a227" } },
  { id: "aindiab", style: "soft", band: "secondary", primary: "#e07a5f", secondary: "#3d405b", paper: "#f4f1de", ink: "#1d1e2c" },
  { id: "port", style: "poster", band: "secondary", primary: "#e07a3d", secondary: "#1b3a4b", paper: "#d9d3c7", bg: "#f6f4f0", ink: "#111820", dark: { primary: "#f2c14e", surface: "#1b3a4b" } },
  { id: "lighthouse", style: "technical", band: "primary", primary: "#0b3c5d", secondary: "#3282b8", paper: "#b8d4e8", bg: "#f4f7fb", ink: "#1b262c", dark: { primary: "#f0a202", surface: "#0b3c5d" } },
  { id: "oasis", style: "soft", band: "primary", primary: "#2a9d8f", secondary: "#e76f51", paper: "#f4ede4", ink: "#1d3330", dark: { primary: "#e9c46a", surface: "#264653" } },
  { id: "atlas", style: "civic", band: "primary", primary: "#2f6b4f", secondary: "#4c6a7a", paper: "#c5d0b8", bg: "#e8eef2", ink: "#1c2830" },
  { id: "maarif", style: "editorial", band: "ink", primary: "#556b2f", secondary: "#8c6a4a", paper: "#e4d5c3", bg: "#f7f3ec", ink: "#2c2825" },
  { id: "rain", style: "technical", band: "secondary", primary: "#3d7a8c", secondary: "#5c6b73", paper: "#d5e3ea", bg: "#e4eef2", ink: "#253237" },
  { id: "garden", style: "soft", band: "primary", primary: "#1f7a4d", secondary: "#6b4f3a", paper: "#dce8d4", bg: "#f3f6ef", ink: "#1c2b22", dark: { primary: "#a3c585" } },
  { id: "clay", style: "soft", band: "secondary", primary: "#a85d4e", secondary: "#6e4b3a", paper: "#e7d3c5", bg: "#f8f1ec", ink: "#2b2422", dark: { primary: "#c8896a" } },
  { id: "kingdom", style: "poster", band: "primary", primary: "#c0392b", secondary: "#1e7a46", paper: "#f0d7d4", bg: "#f8f4ef", ink: "#1a1a1a", dark: { primary: "#c6a15b" } },
  { id: "paper-ink", style: "editorial", band: "ink", primary: "#c4492c", secondary: "#3d4a57", paper: "#e6dfd2", bg: "#f7f3ea", ink: "#1f2933" },
  { id: "night-market", style: "technical", band: "ink", primary: "#2ec4b6", secondary: "#f2a65a", paper: "#e8d5b5", bg: "#f4efe6", ink: "#0f1c2e", dark: { primary: "#f2a65a", secondary: "#2ec4b6", surface: "#1b3048", bg: "#0f1c2e" } },
  { id: "signal", style: "civic", band: "ink", primary: "#1f4e79", secondary: "#1b6233", paper: "#eceae4", bg: "#fbf9f4", ink: "#1e2a33" },
  { id: "white-city", style: "civic", band: "primary", primary: "#2e5a88", secondary: "#c47b4a", paper: "#e7e2da", bg: "#f7f5f2", ink: "#243040", dark: { primary: "#c47b4a" } },
];

const SANS = '"IBM Plex Sans Variable", "IBM Plex Sans Arabic", "Noto Sans Tifinagh", system-ui, sans-serif';
const SERIF = '"IBM Plex Serif", "IBM Plex Sans Arabic", "Noto Sans Tifinagh", Georgia, serif';
const MONO = '"IBM Plex Mono", "IBM Plex Sans Arabic", "Noto Sans Tifinagh", ui-monospace, monospace';

/**
 * Shape, type and depth for each style. Radii override Tailwind's radius scale, so every
 * rounded-* class follows the theme. Shadows may use colour tokens; they resolve per mode.
 */
export const styles: Record<StyleId, Record<string, string>> = {
  civic: {
    "radius-xs": "1px", "radius-sm": "2px", "radius-md": "3px", "radius-lg": "4px", "radius-xl": "6px", "radius-2xl": "8px", "radius-3xl": "10px",
    "font-heading": SANS, "heading-tracking": "-0.03em", "font-weight-bold": "700",
    "font-label": MONO, "label-case": "uppercase", "label-tracking": "0.08em",
    "shadow-card": "0 1px 0 var(--elevation-color)",
    "shadow-lift": "0 12px 24px -14px var(--elevation-color), 0 1px 0 var(--elevation-color)",
    "shadow-pop": "0 24px 48px -18px var(--elevation-color), 0 2px 6px var(--elevation-color)",
    "band-pattern": "linear-gradient(color-mix(in srgb, var(--color-on-band) 9%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-band) 9%, transparent) 1px, transparent 1px)",
    "band-pattern-size": "40px 40px",
  },
  soft: {
    "radius-xs": "4px", "radius-sm": "6px", "radius-md": "8px", "radius-lg": "12px", "radius-xl": "16px", "radius-2xl": "20px", "radius-3xl": "28px",
    "font-heading": SANS, "heading-tracking": "-0.02em", "font-weight-bold": "600",
    "font-label": SANS, "label-case": "none", "label-tracking": "0",
    "shadow-card": "0 1px 3px var(--elevation-color), 0 6px 16px -10px var(--elevation-color)",
    "shadow-lift": "0 16px 32px -14px var(--elevation-color), 0 3px 8px var(--elevation-color)",
    "shadow-pop": "0 28px 56px -20px var(--elevation-color), 0 4px 12px var(--elevation-color)",
    "band-pattern": "radial-gradient(color-mix(in srgb, var(--color-on-band) 16%, transparent) 1.2px, transparent 1.6px)",
    "band-pattern-size": "22px 22px",
  },
  poster: {
    "radius-xs": "0px", "radius-sm": "0px", "radius-md": "0px", "radius-lg": "0px", "radius-xl": "0px", "radius-2xl": "0px", "radius-3xl": "0px",
    "font-heading": SANS, "heading-tracking": "-0.045em", "font-weight-bold": "700",
    "font-label": MONO, "label-case": "uppercase", "label-tracking": "0.1em",
    "shadow-card": "3px 3px 0 var(--color-text)",
    "shadow-lift": "5px 5px 0 var(--color-text)",
    "shadow-pop": "8px 8px 0 var(--color-text)",
    "band-pattern": "repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-on-band) 8%, transparent) 0 2px, transparent 2px 18px)",
    "band-pattern-size": "auto",
  },
  editorial: {
    "radius-xs": "0px", "radius-sm": "1px", "radius-md": "2px", "radius-lg": "2px", "radius-xl": "3px", "radius-2xl": "4px", "radius-3xl": "4px",
    "font-heading": SERIF, "heading-tracking": "-0.015em", "font-weight-bold": "600",
    "font-label": SANS, "label-case": "uppercase", "label-tracking": "0.14em",
    "shadow-card": "0 0 0 0 transparent",
    "shadow-lift": "0 1px 0 var(--color-border-strong)",
    "shadow-pop": "0 20px 44px -22px var(--elevation-color)",
    "band-pattern": "linear-gradient(color-mix(in srgb, var(--color-on-band) 10%, transparent) 1px, transparent 1px)",
    "band-pattern-size": "100% 56px",
  },
  technical: {
    "radius-xs": "1px", "radius-sm": "2px", "radius-md": "2px", "radius-lg": "3px", "radius-xl": "4px", "radius-2xl": "4px", "radius-3xl": "6px",
    "font-heading": SANS, "heading-tracking": "-0.025em", "font-weight-bold": "600",
    "font-label": MONO, "label-case": "uppercase", "label-tracking": "0.06em",
    "shadow-card": "0 0 0 1px var(--color-border), 0 2px 0 var(--color-border)",
    "shadow-lift": "0 0 0 1px var(--color-border-strong), 0 6px 0 -2px var(--color-border-strong)",
    "shadow-pop": "0 0 0 1px var(--color-border-strong), 0 18px 36px -18px var(--elevation-color)",
    "band-pattern": "linear-gradient(color-mix(in srgb, var(--color-on-band) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-band) 7%, transparent) 1px, transparent 1px), linear-gradient(color-mix(in srgb, var(--color-on-band) 13%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-band) 13%, transparent) 1px, transparent 1px)",
    "band-pattern-size": "16px 16px, 16px 16px, 80px 80px, 80px 80px",
  },
};

type RGB = [number, number, number];
const WHITE = "#ffffff";
const BLACK = "#000000";

function toRgb(hex: string): RGB {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as RGB;
}

function toHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;
}

/** Mixes `amount` (0–1) of `other` into `base`. */
function mix(base: string, other: string, amount: number): string {
  const a = toRgb(base);
  const b = toRgb(other);
  return toHex(a.map((c, i) => c + (b[i]! - c) * amount) as RGB);
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Moves `color` towards `target` in small steps until every check passes. */
function adjust(color: string, target: string, checks: Array<[string, number]>): string {
  for (let step = 0; step <= 50; step++) {
    const candidate = mix(color, target, step * 0.02);
    if (checks.every(([other, ratio]) => contrast(candidate, other) >= ratio + 0.05)) return candidate;
  }
  throw new Error(`Cannot reach contrast for ${color} towards ${target}`);
}

/** Dark brand surface with light text and a vivid accent, shared by the hero, final CTA and footer. */
function bandTokens(p: Palette, mode: "light" | "dark"): Record<string, string> {
  const source = p.band === "primary" ? p.primary : p.band === "secondary" ? p.secondary : p.ink;
  let band = adjust(source, BLACK, [[WHITE, 9]]);
  if (mode === "dark") band = adjust(mix(band, BLACK, 0.35), BLACK, [[WHITE, 11]]);
  const onBand = adjust(mix(p.paper, WHITE, 0.75), WHITE, [[band, 7]]);
  const onBandMuted = adjust(mix(onBand, band, 0.3), onBand, [[band, 4.5]]);
  const accentSource = p.dark?.primary ?? (p.band === "primary" ? p.secondary : p.primary);
  const bandAccent = adjust(accentSource, WHITE, [[band, 4.5]]);
  return { "color-band": band, "color-on-band": onBand, "color-on-band-muted": onBandMuted, "color-band-accent": bandAccent };
}

function lightTokens(p: Palette): Record<string, string> {
  const bg = p.bg ?? mix(p.paper, WHITE, 0.6);
  const surface = mix(bg, WHITE, 0.7);
  const muted = p.paper;
  const text = adjust(p.ink, BLACK, [[bg, 7], [surface, 7], [muted, 7]]);
  const textMuted = adjust(mix(p.ink, bg, 0.35), p.ink, [[bg, 4.5], [surface, 4.5], [muted, 4.5]]);
  const primary = adjust(p.primary, p.ink, [[WHITE, 4.5], [surface, 4.5], [bg, 4.5]]);
  const primaryHover = adjust(mix(primary, p.ink, 0.25), BLACK, [[WHITE, 4.5]]);
  const accent = mix(primary, WHITE, 0.86);
  const onAccent = adjust(primary, p.ink, [[accent, 4.5]]);
  return {
    "color-bg": bg,
    "color-surface": surface,
    "color-surface-muted": muted,
    "color-text": text,
    "color-text-muted": textMuted,
    "color-border": mix(bg, p.ink, 0.14),
    "color-border-strong": adjust(mix(bg, p.ink, 0.4), p.ink, [[surface, 3], [bg, 3]]),
    "color-primary": primary,
    "color-primary-hover": primaryHover,
    "color-on-primary": WHITE,
    "color-secondary": adjust(p.secondary, p.ink, [[surface, 3], [bg, 3]]),
    "color-accent": accent,
    "color-on-accent": onAccent,
    "color-link": primary,
    "color-focus": primary,
    ...bandTokens(p, "light"),
  };
}

function darkTokens(p: Palette): Record<string, string> {
  const surface = p.dark?.surface ?? mix(p.ink, WHITE, 0.03);
  const bg = p.dark?.bg ?? mix(surface, BLACK, 0.38);
  const muted = mix(surface, WHITE, 0.07);
  const text = adjust(mix(p.paper, WHITE, 0.55), WHITE, [[bg, 7], [surface, 7], [muted, 7]]);
  const textMuted = adjust(mix(text, surface, 0.35), text, [[bg, 4.5], [surface, 4.5], [muted, 4.5]]);
  const primary = adjust(p.dark?.primary ?? p.primary, WHITE, [[surface, 4.5], [bg, 4.5], [muted, 3]]);
  const primaryHover = mix(primary, WHITE, 0.2);
  const accent = mix(surface, primary, 0.2);
  return {
    "color-bg": bg,
    "color-surface": surface,
    "color-surface-muted": muted,
    "color-text": text,
    "color-text-muted": textMuted,
    "color-border": mix(surface, WHITE, 0.13),
    "color-border-strong": adjust(mix(surface, WHITE, 0.3), WHITE, [[surface, 3], [bg, 3]]),
    "color-primary": primary,
    "color-primary-hover": primaryHover,
    "color-on-primary": bg,
    "color-secondary": adjust(p.dark?.secondary ?? p.secondary, WHITE, [[surface, 3], [bg, 3]]),
    "color-accent": accent,
    "color-on-accent": adjust(primary, WHITE, [[accent, 4.5]]),
    "color-link": primary,
    "color-focus": primary,
    ...bandTokens(p, "dark"),
  };
}

function rgbTriplet(hex: string) {
  return toRgb(hex).join(" ");
}

function block(selector: string, tokens: Record<string, string>, extra: string[] = []) {
  const lines = Object.entries(tokens).map(([name, value]) => `  --${name}: ${value};`);
  return `${selector} {\n${[...lines, ...extra].join("\n")}\n}\n`;
}

export function generateThemesCss(): string {
  const parts = [
    "/*\n * GENERATED by scripts/generate-themes.ts. Do not edit by hand:\n * change the palette there and run `npx tsx scripts/generate-themes.ts`.\n */\n",
  ];
  for (const p of palettes) {
    const light = lightTokens(p);
    const dark = darkTokens(p);
    // The on-primary check is repeated on the generated pair so a bad palette fails loudly.
    if (contrast(dark["color-on-primary"]!, dark["color-primary"]!) < 4.5) throw new Error(`${p.id}: dark on-primary contrast`);
    parts.push(`/* ${p.id} · ${p.style} */`);
    parts.push(block(`:root[data-palette="${p.id}"]`, light, [`  --elevation-color: rgb(${rgbTriplet(p.ink)} / 0.1);`]));
    parts.push(block(`:root[data-palette="${p.id}"][data-theme="dark"]`, dark, ["  --elevation-color: rgb(0 0 0 / 0.45);"]));
    parts.push(block(`html[data-palette="${p.id}"]`, styles[p.style]));
    parts.push(
      `[data-swatch="${p.id}"] {\n  --swatch-1: ${p.primary};\n  --swatch-2: ${p.secondary};\n  --swatch-3: ${p.paper};\n  --swatch-4: ${p.ink};\n}\n`,
    );
  }
  return parts.join("\n");
}

const invokedDirectly = process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/generate-themes.ts");
if (invokedDirectly) {
  const target = join(process.cwd(), "src/styles/themes.css");
  writeFileSync(target, generateThemesCss());
  console.log(`Wrote ${palettes.length} palettes to src/styles/themes.css`);
}
