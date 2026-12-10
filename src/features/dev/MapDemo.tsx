import { lazy, Suspense, useState } from "react";
import { reportStatuses } from "@/domain/status";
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

/** Deterministic fake reports clustered around a few neighbourhoods (no real data). */
export function demoPoints(count = 160): MapPoint[] {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const hubs: Array<[number, number, number]> = [
    [33.5892, -7.6328, 0.012],
    [33.5731, -7.5898, 0.02],
    [33.5401, -7.6702, 0.015],
    [33.5952, -7.5205, 0.018],
  ];
  return Array.from({ length: count }, (_, index) => {
    const [lat, lng, spread] = hubs[index % hubs.length]!;
    return {
      id: `demo-${index}`,
      lat: lat + (random() - 0.5) * spread * 2,
      lng: lng + (random() - 0.5) * spread * 2,
      status: reportStatuses[index % reportStatuses.length]!,
    };
  });
}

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
        <ReportsMap className="h-[28rem]" view={demoView} label="Demo reports map" points={points} mode={mode} selectedId={selectedId} onSelect={(point) => setSelectedId(point.id)} />
        <LocationPicker view={demoView} value={pin} accuracy={pin ? 40 : null} onChange={setPin} label="Demo location picker" />
      </Suspense>
    </div>
  );
}
