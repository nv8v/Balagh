import { CircleAlert, Inbox, LoaderCircle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { errorMessageKey } from "@/domain/errors";
import { Button } from "./Button";

export function LoadingState({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-16 text-text-muted animate-fade-in">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent text-on-accent">
        <LoaderCircle aria-hidden className="size-6 animate-spin" />
      </span>
      <span className="font-medium">{label ?? t("common.loading")}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-danger/40 bg-danger-bg px-6 py-10 text-center text-danger animate-fade-rise">
      <span className="flex size-12 items-center justify-center rounded-full bg-surface">
        <CircleAlert aria-hidden className="size-6" />
      </span>
      <p className="text-lg font-semibold">{t("errors.title")}</p>
      <p className="max-w-md">{t(errorMessageKey(error))}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-1">
          <RotateCcw aria-hidden className="size-4" />
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, body, action, icon }: { title: ReactNode; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-14 text-center animate-fade-rise">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-accent text-on-accent">
        {icon ?? <Inbox aria-hidden className="size-8" />}
      </span>
      <p className="text-xl font-semibold">{title}</p>
      {body && <p className="max-w-md text-text-muted">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
