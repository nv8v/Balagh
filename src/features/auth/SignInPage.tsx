
import { ArrowLeft, EyeOff, ListChecks, LoaderCircle, MapPinOff } from "lucide-react";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";

import { LogoMark } from "@/app/layout/Logo";
import { supabase } from "@/data/supabase";
import { detectFormTrap, minFillMs } from "@/domain/form-traps";
import { limits } from "@/domain/limits";
import { passwordPolicySchema } from "@/domain/report-schema";
import { CityMap } from "@/features/landing/CityMap";
import { HoneypotField, readHoneypot, reportFormTrap, useElapsed } from "@/features/security/formTraps";
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from "@/features/security/Turnstile";
import { isLocaleCode } from "@/i18n/languages";
import { cn } from "@/shared/lib/cn";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Field, Input } from "@/shared/ui/Field";
import { useAuth } from "./AuthProvider";
import { PasswordRules } from "./PasswordRules";
import { RESET_PASSWORD_PATH } from "./recovery";
import { safeRedirect } from "./safeRedirect";

type AuthMode = "signIn" | "signUp" | "magicLink" | "forgotPassword";

type AuthErrorLike = { status?: number; code?: string; message?: string };

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export default function SignInPage() {
  const { t, i18n } = useTranslation();
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<AuthMode>(() =>
    (location.state as { mode?: string } | null)?.mode === "forgotPassword" ? "forgotPassword" : "signIn",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captcha = useRef<TurnstileHandle>(null);
  const elapsed = useElapsed(mode);
  const onCaptchaToken = useCallback((token: string | null) => setCaptchaToken(token), []);

  const redirectTo = safeRedirect((location.state as { from?: unknown } | null)?.from);

  const callbackUrl = new URL(
    `${import.meta.env.BASE_URL}auth/callback`,
    window.location.origin,
  ).toString();
  const resetPasswordUrl = new URL(
    `${import.meta.env.BASE_URL}${RESET_PASSWORD_PATH.slice(1)}`,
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
        options: { emailRedirectTo: callbackUrl, captchaToken: captchaToken ?? undefined },
      });

      if (resendError) throw resendError;

      setResendSent(true);
    } catch (caught) {
      const authError = caught as {
        status?: number;
        code?: string;
      };

      console.error("Balagh resend error:", caught);

      if (
        authError.status === 429 ||
        authError.code === "over_email_send_rate_limit"
      ) {
        setError(t("auth.errorEmailRateLimit"));
      } else {
        setError(t("auth.errorResend"));
      }
    } finally {
      captcha.current?.reset();
      setResending(false);
    }
  }

  /** What a bot sees after tripping a trap: the same answer a real request would get, with nothing sent. */
  async function showDecoyOutcome() {
    await wait(600 + Math.random() * 900);
    if (mode === "signIn") setError(t("auth.errorInvalid"));
    else if (mode === "signUp") setSuccess("confirm");
    else if (mode === "forgotPassword") setSuccess("reset");
    else setSuccess("magic");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || busy) return;

    setError("");
    setSuccess("");
    setResendSent(false);

    const elapsedMs = elapsed();
    const trap = detectFormTrap({
      honeypot: readHoneypot(event.currentTarget),
      elapsedMs,
      minFillMs: mode === "signUp" ? minFillMs.signUp : undefined,
    });

    if (mode === "signUp" && !trap) {
      const policy = passwordPolicySchema.safeParse(password);
      if (!policy.success) {
        setError(t(policy.error.issues[0]!.message, { min: limits.passwordMin }));
        return;
      }
    }

    if (turnstileSiteKey && !captchaToken && !trap) {
      setError(t("auth.captchaRequired"));
      return;
    }

    setBusy(true);

    if (trap) {
      reportFormTrap(trap, mode, elapsedMs);
      try {
        await showDecoyOutcome();
      } finally {
        setBusy(false);
      }
      return;
    }

    const captchaOption = captchaToken ? { captchaToken } : {};

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "signIn") {
        const { data, error: authError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
            options: captchaOption,
          });

        if (authError) throw authError;

        // The password predates the current policy: offer to replace it right away.
        if (data.weakPassword) {
          navigate(RESET_PASSWORD_PATH, { replace: true, state: { reason: "weak" } });
          return;
        }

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
              ...captchaOption,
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

      if (mode === "forgotPassword") {
        // Supabase answers the same way whether or not the address has an account.
        const { error: authError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: resetPasswordUrl,
          ...captchaOption,
        });

        if (authError) throw authError;

        setSuccess("reset");
        return;
      }

      const { error: authError } =
        await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            emailRedirectTo: callbackUrl,
            shouldCreateUser: false,
            ...captchaOption,
          },
        });

      if (authError) throw authError;

      setSuccess("magic");
    } catch (caught) {
      const authError = caught as AuthErrorLike;
      const status = authError.status ?? 0;

      if (import.meta.env.DEV) console.error("Balagh authentication error:", { mode, status, code: authError.code });

      if (status === 429 || authError.code === "over_email_send_rate_limit" || authError.code === "over_request_rate_limit") {
        setError(t("auth.errorEmailRateLimit"));
      } else if (authError.code === "captcha_failed") {
        setError(t("auth.captchaFailed"));
      } else if (mode === "signIn") {
        setError(t("auth.errorInvalid"));
      } else if (mode === "signUp") {
        setError(t(authError.code === "weak_password" ? "auth.resetWeakPassword" : "auth.errorSignUp"));
      } else if (status >= 400 && status < 500) {
        // Unknown address, sign-ups disabled, etc.: answer exactly as for a real account so
        // the form cannot be used to find out which emails are registered.
        setSuccess(mode === "forgotPassword" ? "reset" : "magic");
      } else if (mode === "forgotPassword") {
        setError(t("auth.errorForgotPassword"));
      } else {
        setError(t("auth.errorMagicLink"));
      }
    } finally {
      captcha.current?.reset();
      setBusy(false);
    }
  }

  const title = t(`auth.title_${mode}`);
  const submitLabel = t(`auth.submit_${mode}`);

  const panelPoints = [
    { icon: EyeOff, text: t("landing.trust1Title") },
    { icon: MapPinOff, text: t("landing.trust2Title") },
    { icon: ListChecks, text: t("landing.trust3Title") },
  ];

  return (
    <div className="intro-gated band relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden">
      <CityMap className="absolute inset-0 -z-10 opacity-80" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-band/60 lg:bg-transparent lg:bg-linear-to-r lg:from-band/30 lg:via-band/50 lg:to-band/90 rtl:lg:bg-linear-to-l" />

      <div className="container-page grid w-full max-w-6xl items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_28rem] lg:gap-16">
        <section aria-labelledby="auth-panel-title" className="hidden max-w-lg space-y-8 lg:block">
          <div className="space-y-4">
            <p className="label-style text-xs text-band-accent animate-rise-in" style={{ animationDelay: "500ms" }}>
              {t("common.appName")}
            </p>
            <h2 id="auth-panel-title" className="text-4xl font-bold text-on-band animate-rise-in xl:text-5xl" style={{ animationDelay: "600ms" }}>
              {t("auth.panelTitle")}
            </h2>
            <p className="text-lg text-on-band-muted animate-rise-in" style={{ animationDelay: "700ms" }}>
              {t("auth.panelBody")}
            </p>
          </div>

          <ul className="divide-y divide-on-band/15 border-y border-on-band/15">
            {panelPoints.map((point, index) => (
              <li
                key={point.text}
                className="flex items-center gap-3 py-3 font-medium text-on-band animate-rise-in"
                style={{ animationDelay: `${800 + index * 90}ms` }}
              >
                <point.icon aria-hidden className="size-5 text-band-accent" />
                {point.text}
              </li>
            ))}
          </ul>
        </section>

        <Card className="mx-auto w-full max-w-md space-y-6 p-6 shadow-pop animate-rise-in sm:p-8" style={{ animationDelay: "300ms" }}>
          <div className="space-y-3 text-center">
            <LogoMark className="mx-auto size-12" />
            <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
            <p className="text-text-muted">{t("auth.subtitle")}</p>
          </div>

          <div
            role="group"
            className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1"
            aria-label={t("auth.methods")}
          >
            {(["signIn", "signUp", "magicLink"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => changeMode(item)}
                aria-pressed={mode === item}
                className={cn(
                  "min-h-11 rounded-lg px-2 py-2 text-sm font-semibold transition-[background-color,color,box-shadow] duration-200",
                  mode === item
                    ? "bg-surface text-text shadow-card"
                    : "text-text-muted hover:text-text",
                )}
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
                  : success === "reset"
                    ? t("auth.resetSentTitle")
                    : t("auth.magicSentTitle")
              }
            >
              {success === "reset"
                ? t("auth.resetSentBody", { email })
                : t("auth.checkInbox", { email })}
            </Alert>
          )}

          {success === "confirm" && (
            <div className="space-y-3">
              <Button
                type="button"
                block
                variant="secondary"
                disabled={resending}
                aria-busy={resending}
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

          <form key={mode} onSubmit={handleSubmit} className="relative space-y-4 animate-fade-rise">
            <HoneypotField />
            {mode === "signUp" && (
              <Field id="displayName" label={t("auth.displayName")}>
                <Input
                  id="displayName"
                  name="displayName"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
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

            {mode === "forgotPassword" && (
              <p className="text-sm text-text-muted">{t("auth.forgotPasswordIntro")}</p>
            )}

            {(mode === "signIn" || mode === "signUp") && (
              <Field
                id="password"
                label={t("auth.password")}
                hint={mode === "signUp" ? <PasswordRules password={password} /> : undefined}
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
                  minLength={mode === "signUp" ? limits.passwordMin : undefined}
                  required
                  aria-describedby={mode === "signUp" ? "password-hint" : undefined}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </Field>
            )}

            {mode === "signIn" && (
              <div className="-mt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => changeMode("forgotPassword")}
                  className="link-underline inline-flex min-h-11 items-center text-sm font-medium text-link"
                >
                  {t("auth.forgotPassword")}
                </button>
              </div>
            )}

            <Turnstile ref={captcha} action={mode} onToken={onCaptchaToken} />

            <Button type="submit" size="lg" block disabled={busy} aria-busy={busy}>
              {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
              {busy ? t("common.loading") : submitLabel}
            </Button>

            {mode === "forgotPassword" && (
              <Button type="button" variant="ghost" block onClick={() => changeMode("signIn")}>
                <ArrowLeft aria-hidden className="size-5 rtl:-scale-x-100" />
                {t("auth.backToSignIn")}
              </Button>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
