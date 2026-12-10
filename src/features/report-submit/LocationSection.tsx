import type { Map as MapLibreMap } from "maplibre-gl";
import { Crosshair, LoaderCircle, LocateFixed, ShieldCheck } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Tables } from "@/data/database.types";
import { evaluateFix, isValidLatLng, isWithinBounds, type LatLng } from "@/domain/geo";
import { cityView } from "@/features/map/cityView";
import { Button } from "@/shared/ui/Button";
import { LoadingState } from "@/shared/ui/States";
import { PrivacyNoticeLink } from "./PrivacyNoticeLink";

const LocationPicker = lazy(() => import("@/features/map/LocationPicker"));

type GpsState =
  | "idle"
  | "locating"
  | "found"
  | "approximate"
  | "denied"
  | "unavailable"
  | "insecure"
  | "timeout"
  | "imprecise"
  | "invalid"
  | "outside"
  | "pinOutside";

const messageKeys: Partial<Record<GpsState, string>> = {
  locating: "location.locatingAuto",
  found: "location.gpsFound",
  approximate: "location.gpsApproximate",
  denied: "location.gpsDenied",
  unavailable: "location.gpsUnavailable",
  insecure: "location.gpsInsecure",
  timeout: "location.gpsTimeout",
  imprecise: "location.gpsImprecise",
  invalid: "location.gpsUnavailable",
  outside: "location.gpsOutside",
  pinOutside: "location.pinOutside",
};

const problems = new Set<GpsState>(["denied", "unavailable", "insecure", "timeout", "imprecise", "invalid", "outside", "pinOutside"]);

interface Props {
  city: Tables<"cities">;
  value: LatLng | null;
  onChange: (value: LatLng) => void;
  errorId?: string;
}

function geolocationSupport(): GpsState | null {
  if (typeof window !== "undefined" && window.isSecureContext === false) return "insecure";
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return "unavailable";
  return null;
}

/**
 * Location step: the browser is only asked for the position after the citizen has read the notice and
 * tapped "Use my position". If they already granted it on an earlier visit, the pin is placed on entry.
 * The citizen can always move the pin or place it by hand. A reading is only used when it is valid,
 * precise enough and inside the city.
 */
export function LocationSection({ city, value, onChange, errorId }: Props) {
  const { t } = useTranslation();
  const [gps, setGps] = useState<GpsState>(() => (value ? "idle" : (geolocationSupport() ?? "idle")));
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const map = useRef<MapLibreMap | null>(null);
  // Every request or manual placement bumps this, so a late GPS answer never moves a pin placed since.
  const latestRequest = useRef(0);
  const onReady = useCallback((instance: MapLibreMap) => {
    map.current = instance;
  }, []);

  function locate() {
    const request = ++latestRequest.current;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (request !== latestRequest.current) return;
        const fix = evaluateFix(position.coords, city);
        if (fix.kind !== "ok") {
          setAccuracy(null);
          return setGps(fix.kind);
        }
        onChange(fix.point);
        setAccuracy(fix.accuracy);
        setRecenterKey((key) => key + 1);
        setGps(fix.approximate ? "approximate" : "found");
      },
      (error) => {
        if (request !== latestRequest.current) return;
        setGps(error.code === error.PERMISSION_DENIED ? "denied" : error.code === error.TIMEOUT ? "timeout" : "unavailable");
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  const autoLocate = useEffectEvent((isCancelled: () => boolean) => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((status) => {
        if (isCancelled()) return;
        if (status.state === "denied") setGps("denied");
        else if (status.state === "granted") {
          setGps("locating");
          locate();
        }
      })
      .catch(() => undefined);
  });

  // Without a pin, reuse a permission the citizen already gave; never trigger the browser prompt unasked.
  const startedWithPin = useRef(Boolean(value));
  useEffect(() => {
    if (startedWithPin.current || geolocationSupport()) return;
    let cancelled = false;
    autoLocate(() => cancelled);
    return () => {
      cancelled = true;
      latestRequest.current += 1;
    };
  }, []);

  function requestGpsLocation() {
    const unsupported = geolocationSupport();
    if (unsupported) return setGps(unsupported);
    setGps("locating");
    locate();
  }

  /** Clicks, drags and "pin at centre": the citizen's own choice wins over any pending GPS answer. */
  function placeManually(point: LatLng) {
    latestRequest.current += 1;
    if (!isValidLatLng(point) || !isWithinBounds(point, city)) {
      setGps("pinOutside");
      return;
    }
    setAccuracy(null);
    setGps("idle");
    onChange(point);
  }

  function pinAtCentre() {
    const centre = map.current?.getCenter();
    if (centre) placeManually({ lat: centre.lat, lng: centre.lng });
  }

  const message = messageKeys[gps];

  return (
    <div className="space-y-3">
      <div id="location-consent" className="flex items-start gap-3 rounded-xl border border-primary/20 bg-accent p-4 text-on-accent">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
        <div className="space-y-1">
          <p>{t("location.gpsExplanation")}</p>
          <p className="text-sm">
            {t("location.consentNotice")} <PrivacyNoticeLink section="photos-location" />
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={requestGpsLocation}
          disabled={gps === "locating"}
          aria-describedby={["location-consent", errorId].filter(Boolean).join(" ")}
        >
          {gps === "locating" ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <LocateFixed aria-hidden className="size-5" />}
          {gps === "locating" ? t("location.locating") : t("location.useGps")}
        </Button>
        <Button variant="ghost" onClick={pinAtCentre}>
          <Crosshair aria-hidden className="size-5" />
          {t("location.pinAtCentre")}
        </Button>
      </div>
      <div aria-live="polite" className="space-y-2 text-sm">
        {message && (
          <p className={problems.has(gps) ? "font-medium text-danger" : gps === "approximate" ? "font-medium text-warning" : "text-text-muted"}>
            {t(message, { accuracy: accuracy ?? 0 })}
          </p>
        )}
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
        <LocationPicker
          view={cityView(city)}
          value={value}
          accuracy={accuracy}
          recenterKey={recenterKey}
          onChange={placeManually}
          onReady={onReady}
          label={t("location.mapLabel")}
        />
      </Suspense>
    </div>
  );
}
