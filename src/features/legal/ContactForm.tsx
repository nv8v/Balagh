import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Send } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { FunctionError } from "@/data/account";
import { useSendContact } from "@/data/contact";
import { isLocaleCode } from "@/i18n/languages";
import { contactLimits, contactSchema, contactTopics, type ContactFormValues } from "@/domain/contact";
import { HoneypotField, readHoneypot, useElapsed } from "@/features/security/formTraps";
import { Turnstile, turnstileSiteKey, type TurnstileHandle } from "@/features/security/Turnstile";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Field, Input, Select, Textarea, describedBy } from "@/shared/ui/Field";

const errorKeys: Record<string, string> = {
  rate_limited: "contact.errorRateLimited",
  captcha_failed: "auth.captchaFailed",
  not_configured: "contact.errorUnavailable",
};

/** Messages go to the team inbox through the "contact" Edge Function; Balagh does not store them. */
export function ContactForm() {
  const { t, i18n } = useTranslation();
  const send = useSendContact();
  const elapsed = useElapsed();
  const captcha = useRef<TurnstileHandle>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const onCaptchaToken = useCallback((token: string | null) => setCaptchaToken(token), []);
  const [sent, setSent] = useState(false);
  const form = useForm<ContactFormValues>({
    // Errors appear when a field is left, then update live, so nothing turns red mid-typing.
    mode: "onTouched",
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", topic: "question", message: "" },
  });
  const { errors } = form.formState;
  const message = (key?: string) => (key ? t(key, { min: contactLimits.messageMin }) : undefined);

  const onSubmit = form.handleSubmit(async (values, event) => {
    if (turnstileSiteKey && !captchaToken) return;
    try {
      await send.mutateAsync({
        ...values,
        locale: isLocaleCode(i18n.language) ? i18n.language : "fr",
        elapsedMs: elapsed(),
        honeypot: readHoneypot((event?.target as HTMLFormElement | undefined) ?? null),
        captchaToken,
      });
      form.reset();
      setSent(true);
    } catch {
      // Shown below from send.error.
    } finally {
      captcha.current?.reset();
    }
  });

  const code = send.error instanceof FunctionError ? send.error.code : send.error ? "send_failed" : null;

  return (
    <section id="write" aria-labelledby="contact-form-title" className="mt-10 scroll-mt-24 rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <div className="mb-6 max-w-2xl space-y-2">
        <h2 id="contact-form-title" className="text-2xl font-bold">
          {t("contact.formTitle")}
        </h2>
        <p className="text-text-muted">{t("contact.formBody")}</p>
      </div>
      {sent ? (
        <div className="space-y-4">
          <Alert tone="success" title={t("contact.sent")}>
            {t("contact.sentBody")}
          </Alert>
          <Button variant="secondary" onClick={() => setSent(false)}>
            {t("contact.another")}
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={(event) => void onSubmit(event)} className="relative grid gap-5 md:grid-cols-2">
          <HoneypotField />
          <Field id="contact-name" label={t("contact.name")} optionalLabel={t("common.optional")} error={message(errors.name?.message)}>
            <Input
              id="contact-name"
              autoComplete="name"
              maxLength={contactLimits.nameMax}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={describedBy("contact-name", { error: errors.name })}
              {...form.register("name")}
            />
          </Field>
          <Field id="contact-email" label={t("contact.email")} hint={t("contact.emailHint")} error={message(errors.email?.message)}>
            <Input
              id="contact-email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={describedBy("contact-email", { hint: true, error: errors.email })}
              {...form.register("email")}
            />
          </Field>
          <Field id="contact-topic" label={t("contact.topic")} className="md:col-span-2">
            <Select id="contact-topic" {...form.register("topic")}>
              {contactTopics.map((topic) => (
                <option key={topic} value={topic}>
                  {t(`contact.topic_${topic}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            id="contact-message"
            label={t("contact.message")}
            hint={t("contact.messageHint", { min: contactLimits.messageMin, max: contactLimits.messageMax })}
            error={message(errors.message?.message)}
            className="md:col-span-2"
          >
            <Textarea
              id="contact-message"
              required
              maxLength={contactLimits.messageMax}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={describedBy("contact-message", { hint: true, error: errors.message })}
              {...form.register("message")}
            />
          </Field>
          <div className="space-y-4 md:col-span-2">
            <Turnstile ref={captcha} action="contact" onToken={onCaptchaToken} />
            <p className="text-sm text-text-muted">
              {t("contact.privacyNote")}{" "}
              <Link to="/privacy#retention" className="link-underline font-medium">
                {t("consent.privacyLink")}
              </Link>
            </p>
            {code && <Alert tone="danger">{t(errorKeys[code] ?? "contact.errorGeneric")}</Alert>}
            <Button type="submit" disabled={send.isPending || Boolean(turnstileSiteKey && !captchaToken)} aria-busy={send.isPending}>
              {send.isPending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Send aria-hidden className="size-5 rtl:-scale-x-100" />}
              {send.isPending ? t("contact.sending") : t("contact.send")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
