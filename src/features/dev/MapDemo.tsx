import { lazy, Suspense, useState } from "react";
import { reportStatuses } from "@/domain/status";
import { readPalette } from "@/features/map/palette";
import type { LatLng } from "@/domain/geo";
import type { MapPoint, MapView } from "@/features/map/ReportsMap";
import { Button } from "@/shared/ui/Button";
import { LoadingState } from "@/shared/ui/States";

const ReportsMap = lazy(() => import("@/features/map/ReportsMap"));
const LocationPicker = lazy(() => import("@/features/map/LocationPicker"));

/** Casablanca as seeded in supabase/seed.sql. */
export const demoView: MapView = {
  center: [33.5731, -7.5898],
  zoom: 12,
  bounds: [
    [33.45, -7.76],
    [33.67, -7.4],
  ],
};

/** Deterministic fake reports: one busy neighbourhood, two quiet ones and a few strays, so every colour of the density layer shows. */
export function demoPoints(count = 160): MapPoint[] {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const hubs: Array<[number, number, number, number]> = [
    [33.5892, -7.6328, 0.008, 0.44],
    [33.5731, -7.5898, 0.014, 0.28],
    [33.5401, -7.6702, 0.012, 0.08],
    [33.5952, -7.5205, 0.012, 0.03],
  ];
  return Array.from({ length: count }, (_, index) => {
    const share = index / count;
    let edge = 0;
    const hub = hubs.find(([, , , weight]) => (edge += weight) > share);
    const [lat, lng, spread] = hub ?? [33.56, -7.6, 0.09];
    return {
      id: `demo-${index}`,
      lat: lat + (random() - 0.5) * spread * 2,
      lng: lng + (random() - 0.5) * spread * 2,
      status: reportStatuses[index % reportStatuses.length]!,
      // Most demo reports have a photo; the others show the plain marker.
      thumbnail_path: index % 5 === 4 ? null : `demo/${index}`,
    };
  });
}

/** A made-up "photo" (no real people or places) so the pins can be seen with pictures in them. */
function demoPhoto(path: string): string {
  const index = Number(path.split("/")[1]);
  const palette = readPalette();
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 120;
  const context = canvas.getContext("2d")!;
  const shades = [palette.road, palette.park, palette.water, palette.building3d];
  context.fillStyle = shades[index % shades.length]!;
  context.fillRect(0, 0, 160, 120);
  context.fillStyle = palette.roadCasing;
  context.fillRect(0, 70 + (index % 3) * 8, 160, 50);
  context.fillStyle = palette.label;
  context.beginPath();
  context.ellipse(40 + (index * 23) % 80, 85, 26, 12, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = palette.status[reportStatuses[index % reportStatuses.length]!];
  context.fillRect(10 + (index * 17) % 110, 20, 30, 22);
  return canvas.toDataURL("image/png");
}

const demoPhotos = async (paths: string[]) => new Map(paths.map((path) => [path, demoPhoto(path)]));

export function MapDemo() {
  const [points] = useState(() => demoPoints());
  const [selectedId, setSelectedId] = useState<string>();
  const [pin, setPin] = useState<LatLng | null>({ lat: 33.5892, lng: -7.6328 });
  const [mode, setMode] = useState<"pins" | "hotspots">("pins");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Button size="sm" variant="secondary" className="lg:col-span-2 justify-self-start" aria-pressed={mode === "hotspots"} onClick={() => setMode(mode === "pins" ? "hotspots" : "pins")}>
        {"Toggle 3D hotspots"}
      </Button>
      <Suspense fallback={<LoadingState />}>
        <ReportsMap className="h-[28rem]" view={demoView} label="Demo reports map" points={points} mode={mode} resolvePhotos={demoPhotos} density selectedId={selectedId} onSelect={(point) => setSelectedId(point.id)} />
        <LocationPicker view={demoView} value={pin} accuracy={pin ? 40 : null} onChange={setPin} label="Demo location picker" />
      </Suspense>
    </div>
  );
}
