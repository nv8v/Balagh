import { Box, MapPinOff, Minus, Navigation2, Plus } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/cn";
import { prefersReducedMotion } from "./camera";
import { MapAttribution } from "./MapAttribution";
import { moveCamera, type MapEngine } from "./useMapLibre";

interface Props {
  engine: MapEngine;
  className?: string;
  /** Rounded frame and border; the location picker draws its own. */
  frameClassName?: string;
  /** Show the 3D toggle (buildings and tilt). */
  tiltControl?: boolean;
  /** Shown instead of the map when WebGL is not available. */
  fallback?: ReactNode;
  /** More buttons under the 3D toggle (for example the density layer). */
  controls?: ReactNode;
  children?: ReactNode;
}

const controlButton =
  "press inline-flex size-11 items-center justify-center text-text hover:bg-surface-muted focus-visible:relative focus-visible:z-10 disabled:opacity-50";

/** A square toggle in the control column; `label` is read by screen readers, `pressed` is announced. */
export function MapToggle({ pressed, onToggle, label, disabled, children }: { pressed: boolean; onToggle: () => void; label: string; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      disabled={disabled}
      className={cn(controlButton, "rounded-xl border border-border bg-surface shadow-lift aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-on-accent")}
    >
      {children}
      <span className="sr-only">{label}</span>
    </button>
  );
}

/**
 * Map canvas plus translated controls. The canvas itself stays LTR (tile maths); the controls sit in
 * the page direction, so logical positions mirror them in Arabic and Darija.
 */
export function MapFrame({ engine, className, frameClassName = "rounded-2xl border border-border shadow-card", tiltControl = true, fallback, controls, children }: Props) {
  const { t } = useTranslation();
  const { map, failed, tilt, setTilt, attach } = engine;
  const compass = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!map) return;
    const rotate = () => {
      if (compass.current) compass.current.style.transform = `rotate(${-map.getBearing()}deg)`;
    };
    rotate();
    map.on("rotate", rotate);
    return () => {
      map.off("rotate", rotate);
    };
  }, [map]);

  if (failed) {
    return (
      <div className={cn("flex flex-col items-center justify-center gap-2 bg-surface-muted p-6 text-center text-text-muted", frameClassName, className)}>
        <MapPinOff aria-hidden className="size-8 text-primary" />
        <p className="font-semibold text-text">{t("map.unavailable")}</p>
        {fallback}
      </div>
    );
  }

  const zoom = (delta: number) => {
    if (!map) return;
    if (prefersReducedMotion()) map.setZoom(map.getZoom() + delta);
    else if (delta > 0) map.zoomIn();
    else map.zoomOut();
  };

  return (
    <div className={cn("relative isolate overflow-hidden bg-surface-muted", frameClassName, className)}>
      <div className="absolute inset-0">
        <div ref={attach} dir="ltr" className="size-full" />
      </div>
      <div className="pointer-events-none absolute inset-0 z-10">
        <div className="pointer-events-auto absolute start-3 top-3 flex flex-col gap-2">
          <div role="group" aria-label={t("map.controls")} className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-lift">
            <button type="button" className={controlButton} onClick={() => zoom(1)} disabled={!map}>
              <Plus aria-hidden className="size-5" />
              <span className="sr-only">{t("map.zoomIn")}</span>
            </button>
            <button type="button" className={controlButton} onClick={() => zoom(-1)} disabled={!map}>
              <Minus aria-hidden className="size-5" />
              <span className="sr-only">{t("map.zoomOut")}</span>
            </button>
            <button type="button" className={controlButton} onClick={() => map && moveCamera(map, { bearing: 0 })} disabled={!map}>
              <Navigation2 ref={compass} aria-hidden className="size-5 fill-primary text-primary" />
              <span className="sr-only">{t("map.resetNorth")}</span>
            </button>
          </div>
          {tiltControl && (
            <MapToggle pressed={tilt} onToggle={() => setTilt(!tilt)} label={t("map.view3d")} disabled={!map}>
              <Box aria-hidden className="size-5" />
            </MapToggle>
          )}
          {controls}
        </div>
        <MapAttribution className="pointer-events-auto absolute bottom-0 end-0 rounded-ss-lg bg-surface/90 px-2 py-1 text-text-muted" />
        {children}
      </div>
    </div>
  );
}
