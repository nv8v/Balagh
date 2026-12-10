import type { Feature, FeatureCollection, Polygon } from "geojson";

/**
 * Client-side hexagonal grid for the staff hotspot view. Reports are counted per hexagon of
 * HEX_RADIUS metres (centre to corner, about 240 m across); nothing is sent anywhere.
 */
export const HEX_RADIUS = 140;
export const MAX_COLUMN_HEIGHT = 420;
const MIN_COLUMN_HEIGHT = 30;
/** Columns are drawn slightly smaller than their cell so neighbours stay distinct. */
const COLUMN_SCALE = 0.86;

const SQRT3 = Math.sqrt(3);
const METRES_PER_DEGREE_LAT = 110_540;
const METRES_PER_DEGREE_LNG_AT_EQUATOR = 111_320;

export interface HexProperties {
  count: number;
  /** 0 to 4, for the five colour steps. */
  level: number;
  height: number;
}

interface LatLngLike {
  lat: number;
  lng: number;
}

function projector(origin: LatLngLike) {
  const lngScale = METRES_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((origin.lat * Math.PI) / 180);
  return {
    toMetres: (point: LatLngLike) => ({ x: (point.lng - origin.lng) * lngScale, y: (point.lat - origin.lat) * METRES_PER_DEGREE_LAT }),
    toLngLat: (x: number, y: number): [number, number] => [origin.lng + x / lngScale, origin.lat + y / METRES_PER_DEGREE_LAT],
  };
}

/** Axial coordinates of the pointy-top hexagon containing (x, y). */
export function hexAt(x: number, y: number, radius = HEX_RADIUS): { q: number; r: number } {
  const fq = ((SQRT3 / 3) * x - y / 3) / radius;
  const fr = ((2 / 3) * y) / radius;
  const fs = -fq - fr;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(fs);
  const dq = Math.abs(q - fq);
  const dr = Math.abs(r - fr);
  const ds = Math.abs(s - fs);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q + 0, r: r + 0 };
}

export function hexGrid(points: readonly LatLngLike[], origin: LatLngLike, radius = HEX_RADIUS): FeatureCollection<Polygon, HexProperties> {
  const { toMetres, toLngLat } = projector(origin);
  const cells = new Map<string, { q: number; r: number; count: number }>();
  for (const point of points) {
    const { x, y } = toMetres(point);
    const { q, r } = hexAt(x, y, radius);
    const key = `${q},${r}`;
    const cell = cells.get(key);
    if (cell) cell.count += 1;
    else cells.set(key, { q, r, count: 1 });
  }
  const max = Math.max(1, ...[...cells.values()].map((cell) => cell.count));
  const features = [...cells.values()].map(({ q, r, count }): Feature<Polygon, HexProperties> => {
    const cx = radius * SQRT3 * (q + r / 2);
    const cy = radius * 1.5 * r;
    const ring = Array.from({ length: 7 }, (_, index) => {
      const angle = ((60 * (index % 6) - 30) * Math.PI) / 180;
      return toLngLat(cx + radius * COLUMN_SCALE * Math.cos(angle), cy + radius * COLUMN_SCALE * Math.sin(angle));
    });
    const share = count / max;
    return {
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [ring] },
      properties: { count, level: Math.min(4, Math.floor(share * 5)), height: Math.round(MIN_COLUMN_HEIGHT + share * (MAX_COLUMN_HEIGHT - MIN_COLUMN_HEIGHT)) },
    };
  });
  return { type: "FeatureCollection", features };
}
