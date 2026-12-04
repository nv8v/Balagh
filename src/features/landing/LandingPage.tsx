import {
  ArrowRight,
  BellRing,
  Building2,
  ChevronDown,
  ClipboardCheck,
  EyeOff,
  FilePlus2,
  ListChecks,
  MapPin,
  MapPinOff,
  MapPinned,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { supabase } from "@/data/supabase";
import { useReferenceData } from "@/data/reference";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { useFormat } from "@/i18n/formatting";
import { ButtonLink, buttonClasses } from "@/shared/ui/Button";
import { Reveal } from "@/shared/ui/Reveal";
import { MapPreview } from "./MapPreview";

const faqIds = [1, 2, 3, 4, 5, 6] as const;

function SectionHeading({ id, eyebrow, title, subtitle }: { id: string; eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <Reveal className="mb-10 max-w-2xl space-y-3">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 id={id} className="text-3xl font-bold sm:text-4xl">
        {title}
      </h2>
      {subtitle && <p className="text-lg text-text-muted">{subtitle}</p>}
    </Reveal>
  );
}

function CategoriesPreview() {
  const { t } = useTranslation();
  const format = useFormat();
  const reference = useReferenceData();
  if (!reference.data || reference.data.categories.length === 0) return null;
  return (
    <section aria-labelledby="categories-title" className="container-page py-16 sm:py-20">
      <SectionHeading id="categories-title" title={t("landing.categoriesTitle")} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {reference.data.categories.map((category, index) => (
          <Reveal as="li" key={category.id} delay={Math.min(index, 8) * 50}>
            <div className="group lift-card flex h-full items-center gap-3 rounded-2xl border border-border bg-surface p-4">
              <CategoryIcon icon={category.icon} className="transition-colors group-hover:bg-primary group-hover:text-on-primary" />
              <span className="font-medium">{format.label(category.labels)}</span>
            </div>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

function FaqJsonLd() {
  const { t } = useTranslation();
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqIds.map((id) => ({
      "@type": "Question",
      name: t(`landing.faq${id}Q`),
      acceptedAnswer: { "@type": "Answer", text: t(`landing.faq${id}A`) },
    })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export default function LandingPage() {
  const { t } = useTranslation();
  const { hash } = useLocation();

  // Header and footer links such as "/#faq" scroll to their section.
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [hash]);

  const trust = [
    { icon: EyeOff, title: t("landing.trust1Title"), body: t("landing.trust1Body") },
    { icon: MapPinOff, title: t("landing.trust2Title"), body: t("landing.trust2Body") },
    { icon: ListChecks, title: t("landing.trust3Title"), body: t("landing.trust3Body") },
  ];
  const features = [
    { icon: Timer, title: t("landing.feature1Title"), body: t("landing.feature1Body") },
    { icon: MapPinned, title: t("landing.feature2Title"), body: t("landing.feature2Body") },
    { icon: BellRing, title: t("landing.feature3Title"), body: t("landing.feature3Body") },
    { icon: Building2, title: t("landing.feature4Title"), body: t("landing.feature4Body") },
  ];
  const steps = [
    { icon: FilePlus2, title: t("landing.step1Title"), body: t("landing.step1Body") },
    { icon: ClipboardCheck, title: t("landing.step2Title"), body: t("landing.step2Body") },
    { icon: ShieldCheck, title: t("landing.step3Title"), body: t("landing.step3Body") },
  ];

  return (
    <>
      <FaqJsonLd />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14 lg:py-24">
          <div className="space-y-7 animate-fade-rise">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1 text-sm font-semibold text-text">
              <MapPin aria-hidden className="size-4 text-primary" />
              {t("landing.eyebrow")}
            </p>
            <h1 className="text-4xl font-bold sm:text-5xl lg:text-[3.5rem]">{t("landing.title")}</h1>
            <p className="max-w-xl text-lg text-text-muted sm:text-xl">{t("landing.subtitle")}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/report" size="lg">
                {t("landing.ctaReport")}
                <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
              </ButtonLink>
              <ButtonLink to="/map" variant="secondary" size="lg">
                <MapPinned aria-hidden className="size-5" />
                {t("landing.ctaMap")}
              </ButtonLink>
            </div>
          </div>
          <MapPreview className="aspect-[5/4] w-full sm:aspect-[4/3]" />
        </div>
      </section>

      {/* Trust / context */}
      <section id="privacy" aria-labelledby="trust-title" className="border-b border-border bg-surface-muted">
        <div className="container-page grid gap-8 py-12 lg:grid-cols-[1fr_2.4fr] lg:items-center">
          <Reveal>
            <h2 id="trust-title" className="text-2xl font-bold sm:text-3xl">
              {t("landing.trustTitle")}
            </h2>
          </Reveal>
          <ul className="grid gap-6 sm:grid-cols-3">
            {trust.map((item, index) => (
              <Reveal as="li" key={item.title} delay={index * 90} className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-primary shadow-card">
                  <item.icon aria-hidden className="size-5" />
                </span>
                <div className="space-y-1">
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="text-text-muted">{item.body}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-title" className="container-page py-16 sm:py-24">
        <SectionHeading id="features-title" title={t("landing.featuresTitle")} subtitle={t("landing.featuresSubtitle")} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <Reveal as="li" key={feature.title} delay={index * 90}>
              <div className="group lift-card flex h-full flex-col gap-4 rounded-2xl border border-border bg-surface p-6 shadow-card">
                <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-on-accent transition-colors group-hover:bg-primary group-hover:text-on-primary">
                  <feature.icon aria-hidden className="size-6" />
                </span>
                <h3 className="text-xl font-semibold">{feature.title}</h3>
                <p className="text-text-muted">{feature.body}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how-it-works" aria-labelledby="how-title" className="border-y border-border bg-surface">
        <div className="container-page py-16 sm:py-24">
          <SectionHeading id="how-title" title={t("landing.howTitle")} subtitle={t("landing.howSubtitle")} />
          <ol className="relative grid gap-8 md:grid-cols-3 md:gap-6">
            <span aria-hidden className="absolute inset-x-[16%] top-7 hidden h-px bg-border-strong md:block" />
            {steps.map((step, index) => (
              <Reveal as="li" key={step.title} delay={index * 120} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
                <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full border-4 border-surface bg-primary text-xl font-bold text-on-primary shadow-card">
                  {index + 1}
                </span>
                <div className="space-y-2">
                  <h3 className="flex items-center gap-2 text-xl font-semibold md:justify-center">
                    <step.icon aria-hidden className="size-5 text-primary" />
                    {step.title}
                  </h3>
                  <p className="max-w-xs text-text-muted">{step.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {supabase && <CategoriesPreview />}

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-title" className="container-page py-16 sm:py-24">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <Reveal className="space-y-3">
            <h2 id="faq-title" className="text-3xl font-bold sm:text-4xl">
              {t("landing.faqTitle")}
            </h2>
          </Reveal>
          <Reveal className="divide-y divide-border rounded-2xl border border-border bg-surface shadow-card">
            {faqIds.map((id) => (
              <details key={id} className="group">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-2xl px-5 py-4 text-lg font-semibold transition-colors hover:text-primary">
                  {t(`landing.faq${id}Q`)}
                  <ChevronDown aria-hidden className="size-5 shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <div className="details-body px-5 pb-5 text-text-muted">
                  <p>{t(`landing.faq${id}A`)}</p>
                </div>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Final CTA */}
      <section aria-labelledby="final-title" className="bg-primary text-on-primary">
        <Reveal className="container-page flex flex-col items-start gap-6 py-16 sm:py-20 lg:flex-row lg:items-center lg:justify-between">
          <h2 id="final-title" className="max-w-2xl text-3xl font-bold sm:text-4xl">
            {t("landing.finalTitle")}
          </h2>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link to="/report" className={buttonClasses({ variant: "secondary", size: "lg", className: "border-transparent" })}>
              {t("landing.ctaReport")}
              <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
            </Link>
            <Link to="/map" className="link-underline inline-flex min-h-11 items-center font-semibold">
              {t("landing.finalLink")}
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
