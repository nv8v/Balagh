/**
 * Camera rules shared by every map, kept free of MapLibre imports so they are cheap to test and
 * the WebGL check can run before the map chunk is downloaded.
 */
import { BUILDINGS_ZOOM } from "./style";

export const MAX_PITCH = 55;
export const PICKER_MAX_PITCH = 40;
/** Zoom at which the tilt reaches its maximum. */
export const FULL_TILT_ZOOM = 16.5;
/** Zoom used when the map flies to a selected report. */
export const FOCUS_ZOOM = 16.2;
export const MAX_PIXEL_RATIO = 2;
export const MIN_ZOOM = 10;

/** Pitch for a zoom level: flat below the building zoom, then eased up to the maximum. */
export function pitchForZoom(zoom: number, max = MAX_PITCH): number {
  const t = Math.min(1, Math.max(0, (zoom - BUILDINGS_ZOOM) / (FULL_TILT_ZOOM - BUILDINGS_ZOOM)));
  const eased = t * t * (3 - 2 * t);
  return Math.round(eased * max * 100) / 100;
}

export function pixelRatio(devicePixelRatio = globalThis.devicePixelRatio || 1): number {
  return Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let webgl: boolean | undefined;

/** True when the browser can create a WebGL context (MapLibre needs WebGL 2, or WebGL 1 as fallback). */
export function supportsWebGL(): boolean {
  if (webgl !== undefined) return webgl;
  try {
    const canvas = document.createElement("canvas");
    webgl = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webgl = false;
  }
  return webgl;
}
