import type { CSSProperties } from "react";
import type { ReportStatus } from "@/data/database.types";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { cn } from "@/shared/lib/cn";

/** Illustrative pins (percent positions). Not real reports. */
const pins: Array<{ x: number; y: number; status: ReportStatus }> = [
  { x: 58, y: 34, status: "resolved" },
  { x: 72, y: 52, status: "in_progress" },
  { x: 44, y: 58, status: "under_review" },
  { x: 82, y: 28, status: "submitted" },
  { x: 63, y: 74, status: "accepted" },
  { x: 35, y: 80, status: "resolved" },
  { x: 88, y: 70, status: "in_progress" },
];

/**
 * Decorative, anonymised map preview for the hero: abstract coastline, boulevards and status pins.
 * Drawn with tokens only so it follows the active palette and dark mode.
 */
export function MapPreview({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div aria-hidden className={cn("relative overflow-hidden rounded-3xl border border-border shadow-pop", className)}>
      <div dir="ltr" className="absolute inset-0 animate-map-intro map-grid">
        <svg viewBox="0 0 480 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
          <path d="M0 0H330C300 38 262 58 228 92 186 134 132 142 88 184 54 216 26 250 0 272Z" className="fill-accent" />
          <path d="M330 0C300 38 262 58 228 92 186 134 132 142 88 184 54 216 26 250 0 272" className="fill-none stroke-border-strong" strokeWidth="1.5" strokeDasharray="4 6" />
          <rect x="300" y="250" width="70" height="46" rx="10" className="fill-status-resolved-bg" />
          <rect x="150" y="300" width="54" height="40" rx="10" className="fill-status-resolved-bg" />
          <g className="stroke-border" strokeWidth="14" strokeLinecap="round" fill="none">
            <path d="M120 400C170 300 250 220 480 150" />
            <path d="M260 400C280 300 330 230 400 120 420 90 450 60 480 40" />
            <path d="M40 400C140 330 260 330 480 300" />
            <path d="M230 98C260 180 300 260 330 400" />
          </g>
          <g className="stroke-surface" strokeWidth="9" strokeLinecap="round" fill="none">
            <path d="M120 400C170 300 250 220 480 150" />
            <path d="M260 400C280 300 330 230 400 120 420 90 450 60 480 40" />
            <path d="M40 400C140 330 260 330 480 300" />
            <path d="M230 98C260 180 300 260 330 400" />
          </g>
          <g className="stroke-border" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M160 250L250 210 330 190" />
            <path d="M190 360L210 280 260 250" />
            <path d="M360 340L380 260 440 230" />
            <path d="M300 120L360 170 420 210" />
          </g>
        </svg>

        {pins.map((pin, index) => (
          <span
            key={index}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${pin.x}%`, top: `${pin.y}%` } as CSSProperties}
          >
            <span
              className={cn("balagh-marker size-7", `balagh-marker--${pin.status}`, index === 1 && "balagh-marker--selected")}
              style={{ animationDelay: `${450 + index * 90}ms` }}
            >
              <span className="balagh-marker__dot" />
            </span>
          </span>
        ))}
      </div>

      {!compact && (
        <div
          className="absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 shadow-lift animate-fade-rise sm:inset-x-auto sm:start-4 sm:w-80"
          style={{ animationDelay: "1100ms" }}
        >
          <CategoryIcon icon="construction" />
          <div className="min-w-0 flex-1 space-y-2">
            <span className="block h-2.5 w-3/4 rounded-full bg-surface-muted" />
            <span className="block h-2.5 w-1/2 rounded-full bg-surface-muted" />
          </div>
          <StatusBadge status="in_progress" />
        </div>
      )}
    </div>
  );
}
