/**
 * Generates src/styles/themes.css from the Balagh palettes.
 *
 * Each palette lists its brand colours by role. The generator derives every semantic
 * token (surfaces, text, primary, accent, borders…) for light and dark mode and nudges
 * colours darker or lighter until they meet WCAG AA. Status colours are shared by all
 * palettes and are not generated here.
 *
 * Run with: npx tsx scripts/generate-themes.ts
 * The default palette (Atlantic Civic) lives in app.css and is not generated.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

interface Palette {
  id: string;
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
  { id: "casablanca", primary: "#164e8a", secondary: "#318ce7", paper: "#dcedfa", bg: "#f5f5f0", ink: "#172033", dark: { primary: "#318ce7" } },
  { id: "corniche", primary: "#0e6b8a", secondary: "#f4a261", paper: "#f6e7d4", bg: "#fffdf8", ink: "#123044", dark: { primary: "#f4a261" } },
  { id: "hassan", primary: "#1c4e80", secondary: "#c6a15b", paper: "#e8d7b0", bg: "#f7f4ef", ink: "#1a2330", dark: { primary: "#c6a15b" } },
  { id: "medina", primary: "#c45c26", secondary: "#2f5d50", paper: "#f3e6d4", ink: "#2a211c" },
  { id: "habous", primary: "#0e6b4f", secondary: "#1f4b99", paper: "#f6f1e7", ink: "#1e2a24", dark: { primary: "#c9a227" } },
  { id: "aindiab", primary: "#e07a5f", secondary: "#3d405b", paper: "#f4f1de", ink: "#1d1e2c" },
  { id: "port", primary: "#e07a3d", secondary: "#1b3a4b", paper: "#d9d3c7", bg: "#f6f4f0", ink: "#111820", dark: { primary: "#f2c14e", surface: "#1b3a4b" } },
  { id: "lighthouse", primary: "#0b3c5d", secondary: "#3282b8", paper: "#b8d4e8", bg: "#f4f7fb", ink: "#1b262c", dark: { primary: "#f0a202", surface: "#0b3c5d" } },
  { id: "oasis", primary: "#2a9d8f", secondary: "#e76f51", paper: "#f4ede4", ink: "#1d3330", dark: { primary: "#e9c46a", surface: "#264653" } },
  { id: "atlas", primary: "#2f6b4f", secondary: "#4c6a7a", paper: "#c5d0b8", bg: "#e8eef2", ink: "#1c2830" },
  { id: "maarif", primary: "#556b2f", secondary: "#8c6a4a", paper: "#e4d5c3", bg: "#f7f3ec", ink: "#2c2825" },
  { id: "rain", primary: "#3d7a8c", secondary: "#5c6b73", paper: "#d5e3ea", bg: "#e4eef2", ink: "#253237" },
  { id: "garden", primary: "#1f7a4d", secondary: "#6b4f3a", paper: "#dce8d4", bg: "#f3f6ef", ink: "#1c2b22", dark: { primary: "#a3c585" } },
  { id: "clay", primary: "#a85d4e", secondary: "#6e4b3a", paper: "#e7d3c5", bg: "#f8f1ec", ink: "#2b2422", dark: { primary: "#c8896a" } },
  { id: "kingdom", primary: "#c0392b", secondary: "#1e7a46", paper: "#f0d7d4", bg: "#f8f4ef", ink: "#1a1a1a", dark: { primary: "#c6a15b" } },
  { id: "paper-ink", primary: "#c4492c", secondary: "#3d4a57", paper: "#e6dfd2", bg: "#f7f3ea", ink: "#1f2933" },
  { id: "night-market", primary: "#2ec4b6", secondary: "#f2a65a", paper: "#e8d5b5", bg: "#f4efe6", ink: "#0f1c2e", dark: { primary: "#f2a65a", secondary: "#2ec4b6", surface: "#1b3048", bg: "#0f1c2e" } },
  { id: "signal", primary: "#1f4e79", secondary: "#1b6233", paper: "#eceae4", bg: "#fbf9f4", ink: "#1e2a33" },
  { id: "white-city", primary: "#2e5a88", secondary: "#c47b4a", paper: "#e7e2da", bg: "#f7f5f2", ink: "#243040", dark: { primary: "#c47b4a" } },
];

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

function lightTokens(p: Palette): Record<string, string> {
  const surface = WHITE;
  const bg = p.bg ?? mix(p.paper, WHITE, 0.6);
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
    "color-border": mix(bg, p.ink, 0.12),
    "color-border-strong": adjust(mix(bg, p.ink, 0.4), p.ink, [[surface, 3], [bg, 3]]),
    "color-primary": primary,
    "color-primary-hover": primaryHover,
    "color-on-primary": WHITE,
    "color-secondary": adjust(p.secondary, p.ink, [[surface, 3], [bg, 3]]),
    "color-accent": accent,
    "color-on-accent": onAccent,
    "color-link": primary,
    "color-focus": primary,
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
    parts.push(`/* ${p.id} */`);
    parts.push(block(`:root[data-palette="${p.id}"]`, light, [`  --elevation-color: rgb(${rgbTriplet(p.ink)} / 0.08);`]));
    parts.push(block(`:root[data-palette="${p.id}"][data-theme="dark"]`, dark, ["  --elevation-color: rgb(0 0 0 / 0.4);"]));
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
