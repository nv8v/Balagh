import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/cn";

/** Credits required by OpenFreeMap, OpenMapTiles and OpenStreetMap (ODbL), in the interface language. */
export function MapAttribution({ className }: { className?: string }) {
  const { t } = useTranslation();
  const link = "underline-offset-2 hover:underline";
  return (
    <p aria-label={t("map.attributionLabel")} className={cn("text-xs", className)}>
      <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className={link}>
        {"OpenFreeMap"}
      </a>
      {" · "}
      <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer" className={link}>
        {"© OpenMapTiles"}
      </a>
      {" · "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className={link}>
        {t("map.osmCredit")}
      </a>
    </p>
  );
}
