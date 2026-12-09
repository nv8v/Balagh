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

/** Names an administrator can pick for a category. */
export const categoryIconNames = Object.keys(registry);

const sizes = {
  md: { box: "size-10 rounded-xl", icon: "size-5" },
  lg: { box: "size-14 rounded-2xl", icon: "size-7" },
  xl: { box: "size-16 rounded-2xl", icon: "size-7" },
};

export function CategoryIcon({ icon, className, size = "md" }: { icon: string | undefined; className?: string; size?: keyof typeof sizes }) {
  const Icon = (icon && registry[icon]) || CircleHelp;
  return (
    <span className={cn("flex shrink-0 items-center justify-center bg-accent text-on-accent", sizes[size].box, className)}>
      <Icon aria-hidden className={sizes[size].icon} />
    </span>
  );
}
