import type { ReportStatus } from "@/data/database.types";

/**
 * Bridge between the CSS design tokens and the WebGL map, which cannot read CSS variables.
 * Every map colour is a token or a mix of two tokens, so the map follows the active palette and
 * theme without a single hard-coded colour.
 */

export type PinStatus = ReportStatus | "draft";

export interface MapPalette {
  land: string;
  park: string;
  water: string;
  road: string;
  roadMajor: string;
  roadCasing: string;
  rail: string;
  building: string;
  building3d: string;
  /** Buildings whose height is the 5 m default of the tiles, drawn lighter than measured ones. */
  building3dUnknown: string;
  label: string;
  labelHalo: string;
  primary: string;
  onPrimary: string;
  surface: string;
  /** Ground shadow under pins. */
  shadow: string;
  status: Record<PinStatus, string>;
  /** Five steps from the quietest to the busiest hotspot column. */
  heat: [string, string, string, string, string];
  /** Report-density layer: the ramp colours (green, yellow, orange, red) and the same green fully transparent. */
  density: { none: string; low: string; mid: string; high: string; peak: string };
}

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const statusTokens: Record<PinStatus, string> = {
  draft: "--color-primary",
  submitted: "--color-status-submitted",
  under_review: "--color-status-under-review",
  accepted: "--color-status-accepted",
  in_progress: "--color-status-in-progress",
  resolved: "--color-status-resolved",
  rejected: "--color-status-rejected",
};

/** Token names the map reads; tests check each one is defined for light and dark. */
export const mapTokens = [
  "--color-bg",
  "--color-surface",
  "--color-surface-muted",
  "--color-border",
  "--color-border-strong",
  "--color-text",
  "--color-text-muted",
  "--color-primary",
  "--color-on-primary",
  "--color-accent",
  "--color-info-bg",
  "--color-success-bg",
  "--ground-shadow",
  "--heat-low",
  "--heat-mid",
  "--heat-high",
  "--heat-peak",
  ...Object.values(statusTokens).filter((token) => token !== "--color-primary"),
] as const;

/** Parses #rgb, #rgba, #rrggbb, #rrggbbaa, rgb() and rgba() (comma or space syntax). */
export function parseColor(value: string): Rgba | null {
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,8})$/.exec(text)?.[1];
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length <= 4 ? [...hex].map((digit) => digit + digit).join("") : hex;
    const channel = (index: number) => parseInt(full.slice(index * 2, index * 2 + 2), 16);
    return { r: channel(0), g: channel(1), b: channel(2), a: full.length === 8 ? round(channel(3) / 255) : 1 };
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(text)?.[1];
  if (!fn) return null;
  const parts = fn.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const number = (part: string, scale: number) => (part.endsWith("%") ? (parseFloat(part) / 100) * scale : parseFloat(part));
  const [r, g, b] = parts.slice(0, 3).map((part) => number(part, 255));
  const a = parts[3] === undefined ? 1 : number(parts[3], 1);
  if ([r, g, b, a].some((channel) => channel === undefined || Number.isNaN(channel))) return null;
  return { r: r!, g: g!, b: b!, a };
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

/** #rrggbbaa, which MapLibre parses directly. */
export function formatColor({ r, g, b, a }: Rgba): string {
  const byte = (value: number) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}${byte(a * 255)}`;
}

/** Linear mix of two colours: t = 0 gives `from`, t = 1 gives `to`. */
export function mix(from: Rgba, to: Rgba, t: number): Rgba {
  const lerp = (a: number, b: number) => a + (b - a) * t;
  return { r: lerp(from.r, to.r), g: lerp(from.g, to.g), b: lerp(from.b, to.b), a: lerp(from.a, to.a) };
}

/** Builds the palette from a token reader; pure so it can be tested against the CSS source. */
export function paletteFrom(read: (token: string) => Rgba): MapPalette {
  const bg = read("--color-bg");
  const surface = read("--color-surface");
  const muted = read("--color-surface-muted");
  const border = read("--color-border");
  const strong = read("--color-border-strong");
  const primary = read("--color-primary");
  const accent = read("--color-accent");
  const css = formatColor;
  const building3d = mix(muted, border, 0.65);
  return {
    land: css(bg),
    park: css(mix(bg, read("--color-success-bg"), 0.75)),
    water: css(mix(bg, read("--color-info-bg"), 0.95)),
    road: css(surface),
    roadMajor: css(mix(surface, accent, 0.8)),
    roadCasing: css(border),
    rail: css({ ...strong, a: 0.55 }),
    building: css(mix(muted, border, 0.35)),
    building3d: css(building3d),
    building3dUnknown: css(mix(building3d, bg, 0.45)),
    label: css(read("--color-text-muted")),
    labelHalo: css(bg),
    primary: css(primary),
    onPrimary: css(read("--color-on-primary")),
    surface: css(surface),
    shadow: css(read("--ground-shadow")),
    status: Object.fromEntries(Object.entries(statusTokens).map(([status, token]) => [status, css(read(token))])) as Record<PinStatus, string>,
    density: (() => {
      const low = read("--heat-low");
      return {
        none: css({ ...low, a: 0 }),
        low: css({ ...low, a: 0.55 }),
        mid: css({ ...read("--heat-mid"), a: 0.7 }),
        high: css({ ...read("--heat-high"), a: 0.78 }),
        peak: css({ ...read("--heat-peak"), a: 0.85 }),
      };
    })(),
    heat: [0.2, 0.4, 0.6, 0.8, 1].map((t) => css(mix(accent, primary, t))) as MapPalette["heat"],
  };
}

const fallback: Rgba = { r: 128, g: 128, b: 128, a: 1 };

/** Resolves any CSS colour (including color-mix or named colours) to rgba through a canvas. */
function normalise(value: string, context: CanvasRenderingContext2D | null): Rgba {
  const direct = parseColor(value);
  if (direct || !context) return direct ?? fallback;
  context.fillStyle = "transparent";
  context.fillStyle = value;
  return parseColor(context.fillStyle) ?? fallback;
}

/** Reads the palette for the theme currently applied to <html>. */
export function readPalette(root: Element = document.documentElement): MapPalette {
  const style = getComputedStyle(root);
  const context = document.createElement("canvas").getContext("2d");
  return paletteFrom((token) => normalise(style.getPropertyValue(token), context));
}
