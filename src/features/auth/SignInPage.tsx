
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import { supabase } from "@/data/supabase";
import { isLocaleCode } from "@/i18n/languages";
import { Alert } from "@/shared/ui/Alert";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Field, Input } from "@/shared/ui/Field";
import { useAuth } from "./AuthProvider";

type AuthMode = "signIn" | "signUp" | "magicLink";

export default function SignInPage() {
  const { t, i18n } = useTranslation();
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<AuthMode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;
  const redirectTo = from?.startsWith("/") ? from : "/my-reports";

  const callbackUrl = new URL(
    `${import.meta.env.BASE_URL}auth/callback`,
    window.location.origin,
  ).toString();

  if (loading) return null;
  if (session) return <Navigate to={redirectTo} replace />;

  function changeMode(next: AuthMode) {
    setMode(next);
    setError("");
    setSuccess("");
    setResendSent(false);
  }

  async function handleResendConfirmation() {
    if (!supabase || resending) return;

    setResending(true);
    setError("");
    setResendSent(false);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: callbackUrl },
      });

      if (resendError) throw resendError;

      setResendSent(true);
    } catch (caught) {
      const authError = caught as {
        status?: number;
        code?: string;
      };

      if (
        authError.status === 429 ||
        authError.code === "over_email_send_rate_limit"
      ) {
        setError(t("auth.errorEmailRateLimit"));
      } else {
        setError(t("auth.errorResend"));
      }
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || busy) return;

    setError("");
    setSuccess("");
    setResendSent(false);
    setBusy(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "signIn") {
        const { error: authError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });

        if (authError) throw authError;

        navigate(redirectTo, { replace: true });
        return;
      }

      if (mode === "signUp") {
        const locale = isLocaleCode(i18n.resolvedLanguage)
          ? i18n.resolvedLanguage
          : "fr";

        const { data, error: authError } =
          await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              emailRedirectTo: callbackUrl,
              data: {
                display_name: displayName.trim(),
                preferred_locale: locale,
              },
            },
          });

        if (authError) throw authError;

        if (data.session) {
          navigate(redirectTo, { replace: true });
          return;
        }

        setSuccess("confirm");
        return;
      }

      const { error: authError } =
        await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            emailRedirectTo: callbackUrl,
            shouldCreateUser: false,
          },
        });

      if (authError) throw authError;

      setSuccess("magic");
    } catch (caught) {
      const authError = caught as {
        status?: number;
        code?: string;
      };

      if (
        authError.status === 429 ||
        authError.code === "over_email_send_rate_limit"
      ) {
        setError(t("auth.errorEmailRateLimit"));
      } else if (mode === "signIn") {
        setError(t("auth.errorInvalid"));
      } else if (mode === "signUp") {
        setError(t("auth.errorSignUp"));
      } else {
        setError(t("auth.errorMagicLink"));
      }
    } finally {
      setBusy(false);
    }
  }

  const title = t(`auth.title_${mode}`);
  const submitLabel = t(`auth.submit_${mode}`);

  return (
    <div className="container-page max-w-md py-12">
      <Card className="space-y-6 p-6 sm:p-8">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-sm text-text-muted">
            {t("auth.subtitle")}
          </p>
        </div>

        <div
          className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1"
          aria-label={t("auth.methods")}
        >
          {(["signIn", "signUp", "magicLink"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => changeMode(item)}
              aria-pressed={mode === item}
              className={`rounded-lg px-2 py-2 text-sm font-medium transition-colors ${
                mode === item
                  ? "bg-surface text-text shadow-sm"
                  : "text-text-muted hover:text-text"
              }`}
            >
              {t(`auth.tab_${item}`)}
            </button>
          ))}
        </div>

        {error && <Alert tone="danger">{error}</Alert>}

        {success && (
          <Alert
            tone="success"
            title={
              success === "confirm"
                ? t("auth.confirmSentTitle")
                : t("auth.magicSentTitle")
            }
          >
            {t("auth.checkInbox", { email })}
          </Alert>
        )}

        {success === "confirm" && (
          <div className="space-y-3">
            <Button
              type="button"
              block
              variant="secondary"
              disabled={resending}
              onClick={handleResendConfirmation}
            >
              {resending
                ? t("common.loading")
                : t("auth.resendConfirmation")}
            </Button>

            {resendSent && (
              <Alert tone="success">
                {t("auth.resendSuccess")}
              </Alert>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signUp" && (
            <Field
              id="displayName"
              label={t("auth.displayName")}
            >
              <Input
                id="displayName"
                name="displayName"
                type="text"
                autoComplete="name"
                maxLength={80}
                required
                value={displayName}
                onChange={(event) =>
                  setDisplayName(event.target.value)
                }
              />
            </Field>
          )}

          <Field id="email" label={t("auth.email")}>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>

          {mode !== "magicLink" && (
            <Field
              id="password"
              label={t("auth.password")}
              hint={mode === "signUp" ? t("auth.passwordHint") : undefined}
            >
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={
                  mode === "signUp"
                    ? "new-password"
                    : "current-password"
                }
                minLength={8}
                required
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
              />
            </Field>
          )}

          <Button type="submit" block disabled={busy}>
            {busy ? t("common.loading") : submitLabel}
          </Button>
        </form>
      </Card>
    </div>
  );
}
