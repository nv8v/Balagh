import {
  Armchair,
  CircleHelp,
  Construction,
  Droplets,
  Footprints,
  Lightbulb,
  SprayCan,
  TrafficCone,
  Trash2,
  Trees,
  Volume2,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/shared/lib/cn";

/** Icons available to categories (categories.icon). Unknown names fall back to a neutral icon. */
const registry: Record<string, LucideIcon> = {
  construction: Construction,
  lightbulb: Lightbulb,
  "trash-2": Trash2,
  droplets: Droplets,
  waves: Waves,
  footprints: Footprints,
  "traffic-cone": TrafficCone,
  trees: Trees,
  armchair: Armchair,
  "volume-2": Volume2,
  "spray-can": SprayCan,
  "circle-help": CircleHelp,
};

export function CategoryIcon({ icon, className }: { icon: string | undefined; className?: string }) {
  const Icon = (icon && registry[icon]) || CircleHelp;
  return (
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent", className)}>
      <Icon aria-hidden className="size-5" />
    </span>
  );
}
