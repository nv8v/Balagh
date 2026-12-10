import type { Feature, FeatureCollection, Polygon } from "geojson";
import type { LatLng } from "@/domain/geo";

const METRES_PER_DEGREE_LAT = 110_540;
const METRES_PER_DEGREE_LNG_AT_EQUATOR = 111_320;

/** Polygon approximating a circle of `radius` metres, for the GPS accuracy ring. */
export function circlePolygon(center: LatLng, radius: number, steps = 64): Feature<Polygon> {
  const dLat = radius / METRES_PER_DEGREE_LAT;
  const dLng = radius / (METRES_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((center.lat * Math.PI) / 180));
  const ring = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = ((index % steps) / steps) * 2 * Math.PI;
    return [center.lng + dLng * Math.cos(angle), center.lat + dLat * Math.sin(angle)];
  });
  return { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: {} };
}

export const emptyFeatures: FeatureCollection = { type: "FeatureCollection", features: [] };
