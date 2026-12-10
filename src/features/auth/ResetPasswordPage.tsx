import { KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { supabase } from "@/data/supabase";
import { limits } from "@/domain/limits";
import { newPasswordSchema } from "@/domain/report-schema";
import { Alert } from "@/shared/ui/Alert";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Field, Input, describedBy } from "@/shared/ui/Field";
import { LoadingState } from "@/shared/ui/States";
import { SuccessMark } from "@/shared/ui/SuccessMark";
import { useAuth } from "./AuthProvider";
import { PasswordRules } from "./PasswordRules";
import { passwordUpdateErrorKey, recoveryLinkProblem } from "./recovery";

type FieldErrors = { password?: string; confirm?: string };

/**
 * Landing page of the password recovery email. supabase-js exchanges the link's code for a
 * short-lived recovery session; the new password is then set with auth.updateUser().
 */
export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const { session, loading, recoveryPending, clearRecoveryPending } = useAuth();
  const weakPassword = (useLocation().state as { reason?: string } | null)?.reason === "weak";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (recoveryPending) clearRecoveryPending();
  }, [recoveryPending, clearRecoveryPending]);

  if (loading) return <LoadingState label={t("auth.completing")} />;

  const problem = done ? null : recoveryLinkProblem(window.location);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy) return;
    setError("");
    const parsed = newPasswordSchema.safeParse({ password, confirm });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        next[key] ??= t(issue.message, { min: limits.passwordMin });
      }
      setFieldErrors(next);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (updateError) throw updateError;
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (caught) {
      setError(t(passwordUpdateErrorKey(caught)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page flex max-w-md flex-col py-10 sm:py-14">
      <Card className="space-y-6 p-6 shadow-pop animate-rise-in sm:p-8">
        <div className="space-y-3 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-on-accent">
            <KeyRound aria-hidden className="size-6" />
          </span>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("auth.resetTitle")}</h1>
        </div>

        {done ? (
          <div className="space-y-4">
            <Alert tone="success" title={t("auth.resetSuccessTitle")} icon={<SuccessMark />} className="items-center">
              {t("auth.resetSuccessBody")}
            </Alert>
            <ButtonLink to="/my-reports" block>
              {t("nav.myReports")}
            </ButtonLink>
          </div>
        ) : problem || !session ? (
          <div className="space-y-4">
            <Alert tone="danger" title={t(problem === "expired" ? "auth.resetExpiredTitle" : "auth.resetInvalidTitle")}>
              {t("auth.resetInvalidBody")}
            </Alert>
            <ButtonLink to="/auth/sign-in" state={{ mode: "forgotPassword" }} block>
              {t("auth.resetRequestNew")}
            </ButtonLink>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {weakPassword && <Alert tone="warning">{t("auth.weakPasswordNotice")}</Alert>}
            <p className="text-text-muted">{t("auth.resetIntro", { email: session.user.email ?? "" })}</p>
            {error && <Alert tone="danger">{error}</Alert>}
            <Field id="new-password" label={t("auth.newPassword")} hint={<PasswordRules password={password} />} error={fieldErrors.password}>
              <Input
                id="new-password"
                name="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={limits.passwordMin}
                value={password}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={describedBy("new-password", { hint: true, error: fieldErrors.password })}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field id="confirm-password" label={t("auth.confirmPassword")} error={fieldErrors.confirm}>
              <Input
                id="confirm-password"
                name="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                aria-invalid={Boolean(fieldErrors.confirm)}
                aria-describedby={describedBy("confirm-password", { error: fieldErrors.confirm })}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </Field>
            <Button type="submit" size="lg" block disabled={busy}>
              {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
              {busy ? t("common.loading") : t("auth.resetSubmit")}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
