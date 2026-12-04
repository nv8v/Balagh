import { useId, type CSSProperties } from "react";
import { cn } from "@/shared/lib/cn";
import { logoGeometry as g } from "./logoGeometry";

const tones = {
  primary: {
    "--logo-dark": "var(--color-primary)",
    "--logo-mid": "var(--color-secondary)",
    "--logo-light": "color-mix(in oklab, var(--color-secondary) 60%, var(--color-surface))",
  },
  band: {
    "--logo-dark": "var(--color-on-band)",
    "--logo-mid": "var(--color-band-accent)",
    "--logo-light": "color-mix(in oklab, var(--color-band-accent) 55%, var(--color-on-band))",
  },
} as const;

/**
 * Balagh mark: the Hassan II minaret inside a map-pin ring above Atlantic waves. Colours come
 * from the active theme. `band` is for dark brand surfaces (hero, splash, footer). Callers set the size.
 */
export function LogoMark({ className, tone = "primary" }: { className?: string; tone?: "primary" | "band" }) {
  const mask = `${useId().replace(/:/g, "")}-openings`;
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn("shrink-0", className)} style={tones[tone] as CSSProperties}>
      <defs>
        <mask id={mask}>
          <rect width="64" height="64" fill="white" />
          <path d={g.openings} fill="black" />
        </mask>
      </defs>
      <path d={g.ringStart} fill="none" stroke="var(--logo-dark)" strokeWidth="5" />
      <path d={g.ringEnd} fill="none" stroke="var(--logo-mid)" strokeWidth="5" />
      <g fill="var(--logo-dark)" mask={`url(#${mask})`}>
        <path d={g.mosque} />
        <circle {...g.dome} />
      </g>
      <path d={g.band} fill="var(--logo-mid)" />
      <path d={g.waveTop} fill="var(--logo-light)" />
      <path d={g.waveBottom} fill="var(--logo-mid)" />
    </svg>
  );
}
