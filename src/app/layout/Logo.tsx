import { cn } from "@/shared/lib/cn";

/** `band` is for dark brand surfaces (hero, splash, footer). */
export function LogoMark({ className, tone = "primary" }: { className?: string; tone?: "primary" | "band" }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8 shrink-0", tone === "band" ? "text-band-accent" : "text-primary", className)}>
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <path d="M16 6.5a7 7 0 0 0-7 7c0 5 7 12.5 7 12.5s7-7.5 7-12.5a7 7 0 0 0-7-7Z" fill={tone === "band" ? "var(--color-band)" : "var(--color-on-primary)"} />
      <circle cx="16" cy="13.5" r="2.6" fill="currentColor" />
    </svg>
  );
}
