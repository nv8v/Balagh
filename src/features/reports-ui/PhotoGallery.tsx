import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSignedUrls } from "@/data/reports";
import { getLanguage } from "@/i18n/languages";
import { Dialog } from "@/shared/ui/Dialog";

interface Photo {
  id: string;
  storage_path: string;
}

/** Thumbnails with a keyboard-operable lightbox. Arrow keys follow the reading direction. */
export function PhotoGallery({ photos, reference }: { photos: readonly Photo[]; reference: string }) {
  const { t, i18n } = useTranslation();
  const rtl = getLanguage(i18n.language).dir === "rtl";
  const urls = useSignedUrls(photos.map((photo) => photo.storage_path));
  const [open, setOpen] = useState<number | null>(null);
  // The last photo stays in the viewer while it closes, instead of blanking during the exit.
  const [shown, setShown] = useState(0);
  if (open !== null && open !== shown) setShown(open);

  if (photos.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-text-muted">
        <ImageOff aria-hidden className="size-4" />
        {t("photos.none")}
      </p>
    );
  }

  const go = (delta: number) => setOpen((index) => (index === null ? null : (index + delta + photos.length) % photos.length));
  const current = photos[shown] ?? null;

  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((photo, index) => {
          const url = urls.data?.get(photo.storage_path);
          return (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => setOpen(index)}
                className="group block aspect-square w-full overflow-hidden rounded-xl border border-border bg-surface-muted transition-colors hover:border-border-strong"
              >
                {url ? (
                  <img
                    src={url}
                    alt={t("photos.alt", { index: index + 1, reference })}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <span className="sr-only">{t("photos.alt", { index: index + 1, reference })}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <Dialog open={open !== null} onClose={() => setOpen(null)} title={t("photos.viewer", { index: shown + 1, total: photos.length })} className="w-[min(64rem,calc(100%-2rem))]">
        <div
          className="space-y-3"
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") go(rtl ? -1 : 1);
            if (event.key === "ArrowLeft") go(rtl ? 1 : -1);
          }}
        >
          {current && urls.data?.get(current.storage_path) && (
            <img
              src={urls.data.get(current.storage_path)}
              alt={t("photos.alt", { index: shown + 1, reference })}
              className="max-h-[70vh] w-full rounded-xl object-contain"
            />
          )}
          {photos.length > 1 && (
            <div className="flex justify-between gap-2">
              <button type="button" onClick={() => go(-1)} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 hover:bg-surface-muted">
                <ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" />
                {t("photos.previous")}
              </button>
              <button type="button" onClick={() => go(1)} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 hover:bg-surface-muted">
                {t("photos.next")}
                <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
              </button>
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
