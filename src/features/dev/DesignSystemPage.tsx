import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Send } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { reportStatuses } from "@/domain/status";
import { CategoryIcon, categoryIconNames } from "@/features/reports-ui/CategoryIcon";
import { PasswordRules } from "@/features/auth/PasswordRules";
import { MapDemo } from "@/features/dev/MapDemo";
import { StatusBadge } from "@/features/reports-ui/StatusBadge";
import { languages } from "@/i18n/languages";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Dialog } from "@/shared/ui/Dialog";
import { Field, Input, Select } from "@/shared/ui/Field";
import { ListSkeleton, LoadingState } from "@/shared/ui/States";
import { useToast } from "@/shared/ui/Toast";

/*
 * Development-only reference (registered in the router only when import.meta.env.DEV).
 * Section titles are English developer copy on purpose; every component sample uses the
 * real catalogues, so switching the language in the header shows RTL, Darija and Tifinagh.
 */

const colourTokens: ReadonlyArray<{ name: string; swatch: string; text?: string }> = [
  { name: "bg", swatch: "bg-bg" },
  { name: "surface", swatch: "bg-surface" },
  { name: "surface-muted", swatch: "bg-surface-muted" },
  { name: "text", swatch: "bg-text" },
  { name: "text-muted", swatch: "bg-text-muted" },
  { name: "border", swatch: "bg-border" },
  { name: "border-strong", swatch: "bg-border-strong" },
  { name: "primary / on-primary", swatch: "bg-primary", text: "text-on-primary" },
  { name: "secondary", swatch: "bg-secondary" },
  { name: "accent / on-accent", swatch: "bg-accent", text: "text-on-accent" },
  { name: "band / on-band", swatch: "bg-band", text: "text-on-band" },
  { name: "success", swatch: "bg-success-bg", text: "text-success" },
  { name: "warning", swatch: "bg-warning-bg", text: "text-warning" },
  { name: "danger", swatch: "bg-danger-bg", text: "text-danger" },
  { name: "info", swatch: "bg-info-bg", text: "text-info" },
];

const tones = ["info", "success", "warning", "danger"] as const;
const variants = ["primary", "secondary", "ghost", "danger"] as const;
const sizes = ["sm", "md", "lg"] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} lang="en" dir="ltr" className="text-2xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code dir="ltr" className="font-mono text-sm text-text-muted">
      {children}
    </code>
  );
}

export default function DesignSystemPage() {
  const { t, i18n } = useTranslation();
  const fieldId = useId();
  const toast = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [password, setPassword] = useState("");

  return (
    <div className="container-page space-y-12 py-10">
      <header className="space-y-2">
        <h1 lang="en" dir="ltr" className="text-4xl font-bold">
          {"Design system"}
        </h1>
        <p className="text-text-muted">
          <Code>{`lang=${i18n.language} dir=${i18n.dir()}`}</Code>
        </p>
      </header>

      <Section title="Colour tokens">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {colourTokens.map((token) => (
            <li key={token.name} className="overflow-hidden rounded-xl border border-border">
              <div className={`flex h-16 items-center justify-center font-semibold ${token.swatch} ${token.text ?? ""}`}>
                {token.text ? t("status.resolved") : null}
              </div>
              <p className="p-2">
                <Code>{token.name}</Code>
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Status badges (colour + dot + label, never colour alone)">
        <div className="flex flex-wrap gap-2">
          {reportStatuses.map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
        </div>
      </Section>

      <Section title="Typography and scripts">
        <Card className="space-y-3 p-6">
          <p className="text-4xl font-bold">{t("common.appName")}</p>
          <p className="text-2xl font-semibold">{t("help.title")}</p>
          <p>{t("help.step1Body")}</p>
          <p className="text-sm text-text-muted">{t("help.nextBody")}</p>
          <ul className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
            {languages.map((language) => (
              <li key={language.code} lang={language.htmlLang} dir={language.dir} className="text-lg">
                {language.nativeName}
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Section title="Buttons">
        {sizes.map((size) => (
          <div key={size} className="flex flex-wrap items-center gap-3">
            <Code>{size}</Code>
            {variants.map((variant) => (
              <Button key={variant} variant={variant} size={size}>
                {t("contact.send")}
              </Button>
            ))}
            <Button size={size} disabled>
              {t("contact.send")}
            </Button>
          </div>
        ))}
      </Section>

      <Section title="Alerts (danger uses role=alert, the others role=status)">
        <div className="grid gap-3 md:grid-cols-2">
          {tones.map((tone) => (
            <Alert key={tone} tone={tone}>
              {t("help.nextBody")}
            </Alert>
          ))}
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid max-w-xl gap-4">
          <Field id={`${fieldId}-a`} label={t("contact.name")} hint={t("contact.emailHint")}>
            <Input id={`${fieldId}-a`} aria-describedby={`${fieldId}-a-hint`} />
          </Field>
          <Field id={`${fieldId}-b`} label={t("contact.email")} error={t("validation.emailInvalid")}>
            <Input id={`${fieldId}-b`} type="email" dir="ltr" aria-invalid aria-describedby={`${fieldId}-b-error`} />
          </Field>
          <Field id={`${fieldId}-c`} label={t("filters.status")} optionalLabel={t("common.optional")}>
            <Select id={`${fieldId}-c`}>
              {reportStatuses.map((status) => (
                <option key={status}>{t(`status.${status}`)}</option>
              ))}
            </Select>
          </Field>
        </div>
      </Section>

      <Section title="Category icons">
        <ul className="flex flex-wrap gap-4">
          {categoryIconNames.map((name) => (
            <li key={name} className="flex flex-col items-center gap-1">
              <CategoryIcon icon={name} />
              <Code>{name}</Code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Feedback and overlays (toast stack, dialog, password rules, loading)">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => toast(t("contact.sent"))}>
            {t("contact.sent")}
          </Button>
          <Button variant="secondary" onClick={() => toast(t("errors.title"), "danger")}>
            {t("errors.title")}
          </Button>
          <Button onClick={() => setDialogOpen(true)}>{t("auth.password")}</Button>
        </div>
        <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={t("auth.password")}>
          <Field id={`${fieldId}-password`} label={t("auth.password")} hint={<PasswordRules password={password} />}>
            <Input id={`${fieldId}-password`} type="password" value={password} onChange={(event) => setPassword(event.target.value)} aria-describedby={`${fieldId}-password-hint`} />
          </Field>
        </Dialog>
        <ListSkeleton rows={2} />
        <LoadingState />
      </Section>

      <Section title="Maps (MapLibre, demo data)">
        <MapDemo />
      </Section>

      <Section title="Directional icons (mirrored with rtl:-scale-x-100)">
        <div className="flex flex-wrap items-center gap-4 text-text">
          <ArrowLeft aria-hidden className="size-6 rtl:-scale-x-100" />
          <ArrowRight aria-hidden className="size-6 rtl:-scale-x-100" />
          <ChevronLeft aria-hidden className="size-6 rtl:-scale-x-100" />
          <ChevronRight aria-hidden className="size-6 rtl:-scale-x-100" />
          <Send aria-hidden className="size-6 rtl:-scale-x-100" />
          <Button size="sm">
            {t("pagination.next")}
            <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </Button>
        </div>
      </Section>
    </div>
  );
}
