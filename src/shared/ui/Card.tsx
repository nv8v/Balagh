import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * Surface container. `interactive` adds the hover lift for cards that are links or buttons.
 * Sets its own text colour so a card placed on a band never inherits the band's light text.
 */
export function Card({ className, interactive = false, ...props }: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return <div className={cn("rounded-2xl border border-border bg-surface text-text shadow-card", interactive && "lift-card", className)} {...props} />;
}
