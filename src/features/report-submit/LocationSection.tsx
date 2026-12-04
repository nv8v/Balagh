import type { Map as LeafletMap } from "leaflet";
import { Crosshair, LoaderCircle, LocateFixed, ShieldCheck } from "lucide-react";
import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Tables } from "@/data/database.types";
import { isWithinBounds, type LatLng } from "@/domain/geo";
import type { MapView } from "@/features/map/ReportsMap";
import { Button } from "@/shared/ui/Button";
import { LoadingState } from "@/shared/ui/States";

const LocationPicker = lazy(() => import("@/features/map/LocationPicker"));

type GpsState = "idle" | "locating" | "denied" | "unavailable" | "outside";

interface Props {
  city: Tables<"cities">;
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  errorId?: string;
}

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

export function LocationSection({ city, value, onChange, errorId }: Props) {
  const { t } = useTranslation();
  const [gps, setGps] = useState<GpsState>("idle");
  const map = useRef<LeafletMap | null>(null);
  const onReady = useCallback((instance: LeafletMap) => {
    map.current = instance;
  }, []);

  // Location is only requested after the citizen has read why and pressed the button.
  function requestGpsLocation() {
    if (!("geolocation" in navigator)) return setGps("unavailable");
    setGps("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        if (!isWithinBounds(point, city)) return setGps("outside");
        onChange(point);
        setGps("idle");
      },
      (error) => setGps(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  function pinAtCentre() {
    const centre = map.current?.getCenter();
    if (centre) onChange({ lat: centre.lat, lng: centre.lng });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-accent p-4 text-on-accent">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
        <p>{t("location.gpsExplanation")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={requestGpsLocation} disabled={gps === "locating"} aria-describedby={errorId}>
          {gps === "locating" ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <LocateFixed aria-hidden className="size-5" />}
          {gps === "locating" ? t("location.locating") : t("location.useGps")}
        </Button>
        <Button variant="ghost" onClick={pinAtCentre}>
          <Crosshair aria-hidden className="size-5" />
          {t("location.pinAtCentre")}
        </Button>
      </div>
      <div aria-live="polite" className="text-sm">
        {gps === "denied" && <p className="text-danger">{t("location.gpsDenied")}</p>}
        {gps === "unavailable" && <p className="text-danger">{t("location.gpsUnavailable")}</p>}
        {gps === "outside" && <p className="text-danger">{t("location.gpsOutside")}</p>}
        {value && (
          <p className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-success-bg px-3 py-1 font-medium text-success animate-fade-rise">
            {t("location.selected")}{" "}
            <span dir="ltr" className="font-mono">
              {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
            </span>
          </p>
        )}
      </div>
      <p className="text-sm text-text-muted">{t("location.mapHint")}</p>
      <Suspense fallback={<LoadingState label={t("map.loading")} />}>
        <LocationPicker view={cityView(city)} value={value} onChange={onChange} onReady={onReady} label={t("location.mapLabel")} />
      </Suspense>
    </div>
  );
}
