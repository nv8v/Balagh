import { BellOff, LoaderCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { FunctionError, useUnsubscribe } from "@/data/account";
import { Alert } from "@/shared/ui/Alert";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";

/**
 * Opened from the "stop these emails" link. Nothing changes until the person presses the button,
 * so link scanners that open every URL in an email cannot unsubscribe anyone.
 */
export default function UnsubscribePage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const unsubscribe = useUnsubscribe();
  const result = useRef<HTMLDivElement>(null);
  const code = unsubscribe.error instanceof FunctionError ? unsubscribe.error.code : unsubscribe.error ? "unsubscribe_failed" : null;

  useEffect(() => {
    if (unsubscribe.isSuccess || code) result.current?.focus();
  }, [unsubscribe.isSuccess, code]);

  return (
    <div className="container-page max-w-2xl space-y-6 pb-16">
      <PageHeader title={t("unsubscribe.title")} description={t("unsubscribe.description")} />
      <div ref={result} tabIndex={-1} className="space-y-4 rounded-2xl border border-border bg-surface p-5 outline-none sm:p-6">
        {!token || code === "invalid_link" ? (
          <Alert tone="warning">{t("unsubscribe.invalid")}</Alert>
        ) : unsubscribe.isSuccess ? (
          <Alert tone="success">{t("unsubscribe.done")}</Alert>
        ) : (
          <>
            <p>{t("unsubscribe.confirm")}</p>
            {code && <Alert tone="danger">{t("unsubscribe.failed")}</Alert>}
            <Button disabled={unsubscribe.isPending} aria-busy={unsubscribe.isPending} onClick={() => unsubscribe.mutate(token)}>
              {unsubscribe.isPending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <BellOff aria-hidden className="size-5" />}
              {t("unsubscribe.action")}
            </Button>
          </>
        )}
        <p className="text-sm text-text-muted">{t("unsubscribe.settingsHint")}</p>
        <ButtonLink to="/settings#notifications" variant="secondary" size="sm">
          {t("settings.title")}
        </ButtonLink>
      </div>
    </div>
  );
}
