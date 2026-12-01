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
