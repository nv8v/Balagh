import type { Tables } from "@/data/database.types";
import type { MapView } from "./ReportsMap";

export function cityView(city: Tables<"cities">): MapView {
  return {
    center: [city.center_lat, city.center_lng],
    zoom: city.default_zoom,
    bounds: [
      [city.min_lat, city.min_lng],
      [city.max_lat, city.max_lng],
    ],
  };
}
