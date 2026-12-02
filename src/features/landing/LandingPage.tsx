import { ArrowRight, Camera, ClipboardCheck, MapPin, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/data/supabase";
import { useReferenceData } from "@/data/reference";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { useFormat } from "@/i18n/formatting";
import { ButtonLink } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";

function CategoriesPreview() {
  const { t } = useTranslation();
  const format = useFormat();
  const reference = useReferenceData();
  if (!reference.data || reference.data.categories.length === 0) return null;
  return (
    <section aria-labelledby="categories-title" className="container-page py-8">
      <h2 id="categories-title" className="mb-5 text-xl font-bold sm:text-2xl">
        {t("landing.categoriesTitle")}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {reference.data.categories.map((category) => (
          <li key={category.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 shadow-card">
            <CategoryIcon icon={category.icon} />
            <span className="font-medium">{format.label(category.labels)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LandingPage() {
  const { t } = useTranslation();
  const steps = [
    { icon: Camera, title: t("landing.step1Title"), body: t("landing.step1Body") },
    { icon: MapPin, title: t("landing.step2Title"), body: t("landing.step2Body") },
    { icon: ClipboardCheck, title: t("landing.step3Title"), body: t("landing.step3Body") },
  ];

  return (
    <>
      <section className="border-b border-border bg-surface">
        <div className="container-page grid gap-8 py-12 sm:py-16 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div className="space-y-5">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-sm font-medium text-on-accent">
              <MapPin aria-hidden className="size-4" />
              {t("landing.eyebrow")}
            </p>
            <h1 className="text-3xl font-bold sm:text-4xl lg:text-5xl">{t("landing.title")}</h1>
            <p className="max-w-2xl text-lg text-text-muted">{t("landing.subtitle")}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/report">
                {t("landing.ctaReport")}
                <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
              </ButtonLink>
              <ButtonLink to="/map" variant="secondary">
                {t("landing.ctaMap")}
              </ButtonLink>
            </div>
          </div>
          <Card className="space-y-3 bg-surface-muted p-6">
            <ShieldCheck aria-hidden className="size-8 text-primary" />
            <h2 className="text-lg font-semibold">{t("landing.privacyTitle")}</h2>
            <p className="text-text-muted">{t("landing.privacyBody")}</p>
          </Card>
        </div>
      </section>

      <section aria-labelledby="how-title" className="container-page py-10">
        <h2 id="how-title" className="mb-5 text-xl font-bold sm:text-2xl">
          {t("landing.howTitle")}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Card className="flex h-full gap-4 p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-on-primary">{index + 1}</span>
                <div className="space-y-1">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <step.icon aria-hidden className="size-4 text-text-muted" />
                    {step.title}
                  </h3>
                  <p className="text-sm text-text-muted">{step.body}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {supabase && <CategoriesPreview />}

      <section className="container-page py-8">
        <Card className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">{t("landing.coverageTitle")}</h2>
            <p className="text-text-muted">{t("landing.coverageBody")}</p>
          </div>
          <ButtonLink to="/map" variant="secondary">
            {t("landing.ctaMap")}
          </ButtonLink>
        </Card>
      </section>
    </>
  );
}
