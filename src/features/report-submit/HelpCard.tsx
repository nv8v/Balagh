import { Ban, Check, Lightbulb } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";

const steps = [
  { title: "help.step1Title", body: "help.step1Body" },
  { title: "help.step2Title", body: "help.step2Body" },
  { title: "help.step3Title", body: "help.step3Body" },
] as const;

const avoid = ["help.avoid1", "help.avoid2", "help.avoid3"] as const;

/** First-visit guide above the report form: three steps, what happens next and what not to post. */
export function HelpCard({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <aside aria-labelledby="help-card-title" className="mb-6 space-y-5 rounded-2xl border border-primary/25 bg-accent/60 p-5 sm:p-6 animate-fade-rise">
      <h2 id="help-card-title" className="flex items-center gap-2 text-lg font-bold">
        <Lightbulb aria-hidden className="size-5 text-primary" />
        {t("help.title")}
      </h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-sm font-bold text-on-primary tabular-nums">
              {index + 1}
            </span>
            <div className="space-y-0.5">
              <p className="font-semibold">{t(step.title)}</p>
              <p className="text-sm text-text-muted">{t(step.body)}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 border-t border-primary/20 pt-4 sm:grid-cols-2">
        <div className="space-y-1">
          <h3 className="font-semibold">{t("help.nextTitle")}</h3>
          <p className="text-sm text-text-muted">{t("help.nextBody")}</p>
        </div>
        <div className="space-y-1">
          <h3 className="font-semibold">{t("help.avoidTitle")}</h3>
          <ul className="space-y-1 text-sm text-text-muted">
            {avoid.map((key) => (
              <li key={key} className="flex items-start gap-2">
                <Ban aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Button variant="secondary" size="sm" onClick={onDismiss}>
        <Check aria-hidden className="size-4" />
        {t("help.dismiss")}
      </Button>
    </aside>
  );
}
