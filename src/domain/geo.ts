export interface LatLng {
  lat: number;
  lng: number;
}

export interface Bounds {
  min_lat: number;
  min_lng: number;
  max_lat: number;
  max_lng: number;
}

export function isWithinBounds(point: LatLng, bounds: Bounds): boolean {
  return (
    point.lat >= bounds.min_lat && point.lat <= bounds.max_lat && point.lng >= bounds.min_lng && point.lng <= bounds.max_lng
  );
}

/** Finite, in range, and not the (0, 0) "null island" some devices report when they have no fix. */
export function isValidLatLng(point: LatLng): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180 &&
    !(point.lat === 0 && point.lng === 0)
  );
}

/** Below this radius (metres) a GPS fix is placed as is; above it the citizen is asked to check the pin. */
export const GPS_PRECISE_METRES = 100;
/** Above this radius a fix is too vague to place a pin on a street (Wi-Fi or cell-tower estimates). */
export const GPS_MAX_METRES = 1500;

export type FixResult =
  | { kind: "ok"; point: LatLng; accuracy: number; approximate: boolean }
  | { kind: "invalid" }
  | { kind: "imprecise"; accuracy: number }
  | { kind: "outside" };

/** Decides whether a browser geolocation reading can be used as the report location. */
export function evaluateFix(coords: { latitude: number; longitude: number; accuracy: number }, bounds: Bounds): FixResult {
  const point = { lat: coords.latitude, lng: coords.longitude };
  if (!isValidLatLng(point)) return { kind: "invalid" };
  const accuracy = Number.isFinite(coords.accuracy) && coords.accuracy >= 0 ? Math.round(coords.accuracy) : Number.POSITIVE_INFINITY;
  if (accuracy > GPS_MAX_METRES) return { kind: "imprecise", accuracy };
  if (!isWithinBounds(point, bounds)) return { kind: "outside" };
  return { kind: "ok", point, accuracy, approximate: accuracy > GPS_PRECISE_METRES };
}
