import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/cn";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Native modal dialog: focus trapping, Escape and inert background come from the browser. */
export function Dialog({ open, onClose, title, children, className }: DialogProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto w-[min(36rem,calc(100%-2rem))] rounded-3xl border border-border bg-surface p-0 text-text shadow-pop backdrop:bg-text/40",
        className,
      )}
    >
      {open && (
        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
            <h2 id={titleId} className="text-xl font-semibold">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="-me-2 -mt-2 inline-flex size-11 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
            >
              <X aria-hidden className="size-5" />
              <span className="sr-only">{t("common.close")}</span>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
