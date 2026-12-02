import { CircleAlert, Inbox, LoaderCircle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { errorMessageKey } from "@/domain/errors";
import { Button } from "./Button";

export function LoadingState({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 py-16 text-text-muted">
      <LoaderCircle aria-hidden className="size-6 animate-spin" />
      <span>{label ?? t("common.loading")}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-danger bg-danger-bg px-6 py-10 text-center text-danger">
      <CircleAlert aria-hidden className="size-8" />
      <p className="font-semibold">{t("errors.title")}</p>
      <p className="text-sm">{t(errorMessageKey(error))}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw aria-hidden className="size-4" />
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, body, action, icon }: { title: ReactNode; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong px-6 py-12 text-center">
      {icon ?? <Inbox aria-hidden className="size-10 text-text-muted" />}
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="max-w-md text-text-muted">{body}</p>}
      {action}
    </div>
  );
}
