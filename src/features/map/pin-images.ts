import type { Map as MapLibreMap } from "maplibre-gl";
import type { MapPalette, PinStatus } from "./palette";

/**
 * Report pins are teardrop markers like the ones people know from other map apps: a status-coloured
 * body, a ring in the surface colour and, inside it, the photo of the problem. They are drawn once
 * per report on a canvas and handed to MapLibre as images, so the map still renders them with WebGL.
 * Every colour comes from the palette (design tokens); nothing is hard-coded here.
 */

/** CSS pixels. The canvas is drawn at `ratio` times this size for sharp edges on dense screens. */
export const PIN = { width: 46, height: 58, radius: 19, centerX: 23, centerY: 23, tipY: 56, ring: 4.5, ratio: 2 } as const;

export const pinImageId = (status: PinStatus) => `pin-${status}`;
export const photoImageId = (reportId: string) => `photo-${reportId}`;

export const pinStatuses: readonly PinStatus[] = ["draft", "submitted", "under_review", "accepted", "in_progress", "resolved", "rejected"];

/** Where the straight sides of the teardrop leave the circular head. */
export function pinGeometry() {
  const { radius, centerX, centerY, tipY } = PIN;
  const phi = Math.acos(radius / (tipY - centerY));
  const dx = radius * Math.sin(phi);
  const dy = radius * Math.cos(phi);
  return { phi, tip: [centerX, tipY] as const, right: [centerX + dx, centerY + dy] as const, left: [centerX - dx, centerY + dy] as const };
}

function teardrop(context: CanvasRenderingContext2D) {
  const { phi, tip, right } = pinGeometry();
  context.beginPath();
  context.moveTo(tip[0], tip[1]);
  context.lineTo(right[0], right[1]);
  // Over the top of the head, counter-clockwise, back down to the left tangent point.
  context.arc(PIN.centerX, PIN.centerY, PIN.radius, Math.PI / 2 - phi, Math.PI / 2 + phi, true);
  context.closePath();
}

type Photo = HTMLImageElement | ImageBitmap;

function sourceSize(source: Photo): { width: number; height: number } {
  return source instanceof HTMLImageElement ? { width: source.naturalWidth, height: source.naturalHeight } : { width: source.width, height: source.height };
}

/** Draws the photo so it fills the circle (like `object-fit: cover`). */
function drawCover(context: CanvasRenderingContext2D, source: Photo, radius: number) {
  const { width, height } = sourceSize(source);
  if (!width || !height) return;
  const side = Math.min(width, height);
  const sx = (width - side) / 2;
  const sy = (height - side) / 2;
  context.drawImage(source, sx, sy, side, side, PIN.centerX - radius, PIN.centerY - radius, radius * 2, radius * 2);
}

/** One pin as pixels. Without a photo the head shows a plain dot, so a report without picture still has a marker. */
export function renderPin(color: string, palette: Pick<MapPalette, "surface">, photo?: Photo): ImageData | null {
  const canvas = document.createElement("canvas");
  canvas.width = PIN.width * PIN.ratio;
  canvas.height = PIN.height * PIN.ratio;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.scale(PIN.ratio, PIN.ratio);

  teardrop(context);
  context.fillStyle = color;
  context.fill();
  context.lineJoin = "round";
  context.lineWidth = 2.5;
  context.strokeStyle = palette.surface;
  context.stroke();

  const inner = PIN.radius - PIN.ring;
  context.beginPath();
  context.arc(PIN.centerX, PIN.centerY, inner + 2, 0, Math.PI * 2);
  context.fillStyle = palette.surface;
  context.fill();

  context.save();
  context.beginPath();
  context.arc(PIN.centerX, PIN.centerY, inner, 0, Math.PI * 2);
  context.clip();
  if (photo) {
    drawCover(context, photo, inner);
  } else {
    context.fillStyle = palette.surface;
    context.fillRect(0, 0, PIN.width, PIN.height);
    context.beginPath();
    context.arc(PIN.centerX, PIN.centerY, 5, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }
  context.restore();

  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function put(map: MapLibreMap, id: string, data: ImageData) {
  if (map.hasImage(id)) map.updateImage(id, data);
  else map.addImage(id, data, { pixelRatio: PIN.ratio });
}

/** The photo-less pin of every status; the fallback while a photo loads and for reports without one. */
export function addStatusPins(map: MapLibreMap, palette: MapPalette) {
  for (const status of pinStatuses) {
    const data = renderPin(palette.status[status], palette);
    if (data) put(map, pinImageId(status), data);
  }
}

export interface PinPhotoSource {
  /** Storage path of the report's thumbnail and its status, by report id. */
  thumbnails: () => ReadonlyMap<string, { path: string; status: PinStatus }>;
  /** Turns storage paths into short-lived image URLs. */
  resolve: (paths: string[]) => Promise<Map<string, string>>;
  palette: () => MapPalette | null;
  /**
   * Called once a batch of photos is ready. MapLibre lays out a symbol with the image it had at that
   * moment, so the owner re-sets the source data to make the pins pick up their photos.
   */
  onLoaded: () => void;
}

const BATCH = 40;
const KEEP = 160;

async function decode(url: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  // Needed to read the pixels back; the storage service answers with CORS headers.
  image.crossOrigin = "anonymous";
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/**
 * Loads the photos of the pins that are on screen (never the whole city), a batch at a time, and
 * swaps each pin's image once its photo is ready. Pins whose photo fails keep the plain marker.
 */
export function createPinPhotos(map: MapLibreMap, source: PinPhotoSource) {
  const decoded = new Map<string, HTMLImageElement | null>();
  const loading = new Set<string>();
  let running = false;

  const paint = (id: string) => {
    const palette = source.palette();
    const entry = source.thumbnails().get(id);
    const image = decoded.get(id);
    if (!palette || !entry || !image) return;
    const data = renderPin(palette.status[entry.status], palette, image);
    if (data) put(map, photoImageId(id), data);
  };

  const visibleIds = () => {
    if (!map.getLayer("pins")) return [];
    const ids = map.queryRenderedFeatures({ layers: ["pins"] }).map((feature) => String(feature.properties?.id));
    return [...new Set(ids)];
  };

  async function refresh() {
    if (running) return;
    const thumbnails = source.thumbnails();
    const visible = visibleIds();
    const wanted = visible.filter((id) => thumbnails.has(id) && !decoded.has(id) && !loading.has(id)).slice(0, BATCH);
    if (wanted.length === 0) return;
    running = true;
    wanted.forEach((id) => loading.add(id));
    try {
      const urls = await source.resolve(wanted.map((id) => thumbnails.get(id)!.path));
      await Promise.all(
        wanted.map(async (id) => {
          const url = urls.get(thumbnails.get(id)!.path);
          decoded.set(id, url ? await decode(url) : null);
          paint(id);
        }),
      );
      if (wanted.some((id) => decoded.get(id))) source.onLoaded();
    } catch {
      wanted.forEach((id) => decoded.set(id, null));
    } finally {
      wanted.forEach((id) => loading.delete(id));
      running = false;
    }
    evict(new Set(visible));
  }

  /** Keeps memory bounded when someone pans across a large city. */
  function evict(keep: Set<string>) {
    if (decoded.size <= KEEP) return;
    for (const id of decoded.keys()) {
      if (decoded.size <= KEEP) break;
      if (keep.has(id)) continue;
      decoded.delete(id);
      if (map.hasImage(photoImageId(id))) map.removeImage(photoImageId(id));
    }
  }

  const onIdle = () => void refresh();
  map.on("idle", onIdle);

  return {
    refresh,
    /** Redraws every loaded pin, after the theme changed. */
    repaint() {
      for (const id of decoded.keys()) paint(id);
    },
    destroy() {
      map.off("idle", onIdle);
    },
  };
}
