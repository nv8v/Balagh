import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

/** Surface container. `interactive` adds the hover lift for cards that are links or buttons. */
export function Card({ className, interactive = false, ...props }: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return <div className={cn("rounded-2xl border border-border bg-surface shadow-card", interactive && "lift-card", className)} {...props} />;
}
