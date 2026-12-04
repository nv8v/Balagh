import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { processPhoto, validatePhotoFile, type ProcessedPhoto } from "@/domain/images";
import { acceptedPhotoTypes, limits } from "@/domain/limits";

export interface PickedPhoto {
  id: string;
  photo: ProcessedPhoto;
  previewUrl: string;
}

interface Props {
  photos: PickedPhoto[];
  onChange: (photos: PickedPhoto[]) => void;
}

export function PhotoPicker({ photos, onChange }: Props) {
  const { t } = useTranslation();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const latest = useRef(photos);

  useEffect(() => {
    latest.current = photos;
  }, [photos]);
  useEffect(() => () => latest.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)), []);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setBusy(true);
    const next = [...photos];
    const issues: string[] = [];
    for (const file of Array.from(files)) {
      if (next.length >= limits.photosMax) {
        issues.push(t("validation.tooManyPhotos", { max: limits.photosMax }));
        break;
      }
      const problem = validatePhotoFile(file);
      if (problem) {
        issues.push(`${file.name}: ${t(problem, { max: Math.round(limits.photoInputMaxBytes / 1024 / 1024) })}`);
        continue;
      }
      try {
        const photo = await processPhoto(file);
        next.push({ id: crypto.randomUUID(), photo, previewUrl: URL.createObjectURL(photo.blob) });
      } catch {
        issues.push(`${file.name}: ${t("validation.photoUnreadable")}`);
      }
    }
    setProblems(issues);
    setBusy(false);
    onChange(next);
    if (input.current) input.current.value = "";
  }

  function remove(id: string) {
    const item = photos.find((photo) => photo.id === id);
    if (item) URL.revokeObjectURL(item.previewUrl);
    onChange(photos.filter((photo) => photo.id !== id));
  }

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((item, index) => (
          <li key={item.id} className="relative animate-pop-in">
            <img src={item.previewUrl} alt={t("photos.previewAlt", { index: index + 1 })} className="aspect-square w-full rounded-xl border border-border object-cover" />
            <button
              type="button"
              onClick={() => remove(item.id)}
              className="absolute end-1 top-1 inline-flex size-11 items-center justify-center rounded-full bg-surface text-text shadow-card hover:bg-surface-muted"
            >
              <X aria-hidden className="size-4" />
              <span className="sr-only">{t("photos.remove", { index: index + 1 })}</span>
            </button>
          </li>
        ))}
        {photos.length < limits.photosMax && (
          <li>
            <label
              htmlFor={inputId}
              className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border-strong p-1 text-center text-sm font-medium text-text-muted transition-colors hover:border-primary hover:bg-accent hover:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-focus"
            >
              {busy ? <LoaderCircle aria-hidden className="size-6 animate-spin" /> : <ImagePlus aria-hidden className="size-6" />}
              <span>{busy ? t("photos.processing") : t("photos.add")}</span>
              <input
                ref={input}
                id={inputId}
                type="file"
                accept={acceptedPhotoTypes.join(",")}
                multiple
                disabled={busy}
                onChange={(event) => void addFiles(event.target.files)}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      <p className="text-sm text-text-muted">{t("photos.hint", { max: limits.photosMax })}</p>
      {problems.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm font-medium text-danger">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
