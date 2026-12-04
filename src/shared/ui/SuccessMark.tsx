import { cn } from "@/shared/lib/cn";

/** Animated check used to confirm a successful submission. Decorative. */
export function SuccessMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-12 shrink-0 items-center justify-center rounded-full bg-success text-success-bg animate-pop-in", className)}>
      <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          strokeDasharray="30"
          style={{ animation: "draw-stroke 450ms 200ms var(--ease-civic) both" }}
        />
      </svg>
    </span>
  );
}
