/// <reference types="leaflet.markercluster" />
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import type { ReportStatus } from "@/data/database.types";

export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Status-coloured marker drawn with CSS tokens (no bitmap assets, adapts to dark mode). */
export function statusIcon(status: ReportStatus | "draft", selected = false): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<span class="balagh-marker balagh-marker--${status}${selected ? " balagh-marker--selected" : ""}" style="width:28px;height:28px"><span class="balagh-marker__dot"></span></span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  const count = cluster.getChildCount();
  const size = count < 10 ? 36 : count < 100 ? 44 : 52;
  return L.divIcon({
    className: "",
    html: `<span class="balagh-cluster" style="width:${size}px;height:${size}px">${count}</span>`,
    iconSize: [size, size],
  });
}

/** Map controls sit at the reading start (left in LTR, right in RTL). */
export function controlCorner(dir: string, vertical: "top" | "bottom"): L.ControlPosition {
  const start = dir === "rtl" ? "right" : "left";
  const end = dir === "rtl" ? "left" : "right";
  return `${vertical}${vertical === "top" ? start : end}` as L.ControlPosition;
}
