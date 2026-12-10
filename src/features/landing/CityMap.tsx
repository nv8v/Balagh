import { useId, type CSSProperties } from "react";
import { cn } from "@/shared/lib/cn";

type Heat = "resolved" | "progress" | "review" | "rejected";

/** Illustrative hotspots, clusters and pins in viewBox units. Not real reports. */
const hotspots: Array<{ x: number; y: number; r: number; heat: Heat }> = [
  { x: 640, y: 330, r: 150, heat: "progress" },
  { x: 820, y: 260, r: 120, heat: "resolved" },
  { x: 500, y: 470, r: 130, heat: "review" },
  { x: 930, y: 450, r: 110, heat: "resolved" },
  { x: 720, y: 560, r: 100, heat: "rejected" },
];

const clusters: Array<{ x: number; y: number; count: number }> = [
  { x: 652, y: 318, count: 12 },
  { x: 828, y: 250, count: 7 },
  { x: 508, y: 476, count: 9 },
  { x: 940, y: 446, count: 5 },
];

const pins: Array<{ x: number; y: number; heat: Heat }> = [
  { x: 590, y: 260, heat: "resolved" },
  { x: 735, y: 400, heat: "progress" },
  { x: 430, y: 380, heat: "review" },
  { x: 870, y: 350, heat: "resolved" },
  { x: 1010, y: 300, heat: "progress" },
  { x: 610, y: 600, heat: "review" },
  { x: 800, y: 500, heat: "rejected" },
  { x: 360, y: 560, heat: "resolved" },
];

const coast = "M0 300C150 282 262 252 382 232S606 204 706 172C742 160 752 128 770 118C786 128 778 156 808 150C880 128 960 96 1040 74S1150 44 1200 32";

const boulevards = [
  "M0 520C300 470 520 420 700 300S1000 180 1200 168",
  "M682 182C640 300 560 420 380 800",
  "M708 176C704 350 722 560 760 800",
  "M730 172C820 320 980 480 1200 600",
  "M420 236C420 420 560 560 760 560S1060 400 1042 92",
  "M196 272C196 560 460 742 780 742S1200 520 1200 290",
];

const streets = [
  "M520 230L470 520", "M590 214L560 480", "M800 150L840 420", "M880 128L940 360",
  "M440 330L760 300", "M470 420L860 380", "M520 640L1000 520", "M300 600L620 560",
  "M960 240L1180 330", "M120 420L380 460",
];

/**
 * Decorative, abstract map of Casablanca on the dark brand band: coastline, port jetty,
 * ring and radial boulevards, glowing hotspots, cluster counts and status pins.
 * Lines draw in, the city zooms out into place and hotspots fade up in sequence.
 */
export function CityMap({ className, pinsOnly = false, stage = false }: { className?: string; pinsOnly?: boolean; stage?: boolean }) {
  const id = useId().replace(/:/g, "");
  const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

  return (
    <div aria-hidden dir="ltr" className={cn("pointer-events-none overflow-hidden", className)}>
      <div className={cn("size-full", stage && "hero-stage")}>
        <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className={cn("size-full animate-intro-zoom", stage && "origin-bottom")}>
          <defs>
            {(["resolved", "progress", "review", "rejected"] as const).map((heat) => (
              <radialGradient key={heat} id={`${id}-${heat}`}>
                <stop offset="0%" style={{ stopColor: `var(--heat-${heat})`, stopOpacity: 0.55 }} />
                <stop offset="60%" style={{ stopColor: `var(--heat-${heat})`, stopOpacity: 0.14 }} />
                <stop offset="100%" style={{ stopColor: `var(--heat-${heat})`, stopOpacity: 0 }} />
              </radialGradient>
            ))}
          </defs>

          <path d={`${coast}V0H0Z`} className="fill-on-band/[0.06]" />
          <path d={coast} pathLength={1} className="fill-none stroke-on-band/45 animate-line-draw" strokeWidth={2} />

          {!pinsOnly && (
            <>
              <g className="fill-none stroke-on-band/10" strokeWidth={1.25}>
                {streets.map((d, index) => (
                  <path key={d} d={d} pathLength={1} className="animate-line-draw" style={delay(500 + index * 40)} />
                ))}
              </g>
              <g className="fill-none stroke-on-band/25" strokeWidth={2.5} strokeLinecap="round">
                {boulevards.map((d, index) => (
                  <path key={d} d={d} pathLength={1} className="animate-line-draw" style={delay(250 + index * 90)} />
                ))}
              </g>
            </>
          )}

          {hotspots.map((spot, index) => (
            <circle
              key={index}
              cx={spot.x}
              cy={spot.y}
              r={spot.r}
              fill={`url(#${id}-${spot.heat})`}
              className="svg-origin animate-heat"
              style={delay(900 + index * 160)}
            />
          ))}

          {pins.map((pin, index) => (
            <circle
              key={index}
              cx={pin.x}
              cy={pin.y}
              r={7}
              strokeWidth={3}
              className="svg-origin animate-svg-pop stroke-band"
              style={{ ...delay(1300 + index * 70), fill: `var(--heat-${pin.heat})` }}
            />
          ))}

          {!pinsOnly &&
            clusters.map((cluster, index) => (
              <g key={index} className="svg-origin animate-svg-pop" style={delay(1500 + index * 120)}>
                {index === 0 && (
                  <circle cx={cluster.x} cy={cluster.y} r={22} className="svg-origin animate-ring-pulse fill-none stroke-band-accent" strokeWidth={2} />
                )}
                <circle cx={cluster.x} cy={cluster.y} r={22} className="fill-band-accent stroke-band-accent/30" strokeWidth={10} paintOrder="stroke" />
                <text x={cluster.x} y={cluster.y} dy="0.35em" textAnchor="middle" className="fill-band text-[18px] font-bold">
                  {cluster.count}
                </text>
              </g>
            ))}
        </svg>
      </div>
    </div>
  );
}
