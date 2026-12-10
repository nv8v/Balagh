import {
  ArrowRight,
  BellRing,
  Building2,
  Check,
  ClipboardCheck,
  EyeOff,
  FilePlus2,
  ListChecks,
  MapPin,
  MapPinOff,
  MapPinned,
  Plus,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { ReportStatus } from "@/data/database.types";
import { supabase } from "@/data/supabase";
import { useReferenceData } from "@/data/reference";
import { CategoryIcon } from "@/features/reports-ui/CategoryIcon";
import { useFormat } from "@/i18n/formatting";
import { cn } from "@/shared/lib/cn";
import { MaskRise } from "@/shared/ui/MaskRise";
import { ButtonLink } from "@/shared/ui/Button";
import { Reveal } from "@/shared/ui/Reveal";
import { CityMap } from "./CityMap";

const faqIds = [1, 2, 3, 4, 5, 6] as const;
const demoSteps: ReportStatus[] = ["submitted", "under_review", "in_progress", "resolved"];
const demoCurrent = 2;

function index(n: number) {
  return String(n).padStart(2, "0");
}

function SectionHeading({ id, eyebrow, title, subtitle }: { id: string; eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <Reveal className="mb-12 grid gap-4 border-t border-text pt-6 lg:grid-cols-[1fr_1fr] lg:gap-16">
      <div className="space-y-3">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 id={id} className="text-3xl font-bold sm:text-5xl">
          {title}
        </h2>
      </div>
      {subtitle && <p className="max-w-xl self-end text-lg text-text-muted">{subtitle}</p>}
    </Reveal>
  );
}

/** Example report card floating over the hero map: its status moves step by step. */
function DemoReportCard() {
  const { t } = useTranslation();
  return (
    <div
      className="relative w-full max-w-sm rounded-2xl border border-on-band/15 bg-band/80 p-5 text-on-band shadow-pop backdrop-blur-md animate-fade-rise"
      style={{ animationDelay: "1700ms" }}
    >
      <p className="label-style text-xs text-band-accent">{t("landing.demoLabel")}</p>
      <p className="mt-2 text-lg font-semibold">{t("landing.demoTitle")}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-on-band-muted">
        <MapPin aria-hidden className="size-4" />
        {t("landing.demoPlace")}
      </p>
      <ol className="mt-5 space-y-0">
        {demoSteps.map((status, step) => {
          const done = step < demoCurrent;
          const current = step === demoCurrent;
          return (
            <li key={status} className="relative flex items-center gap-3 pb-3 last:pb-0">
              {step < demoSteps.length - 1 && (
                <span aria-hidden className={cn("absolute start-[11px] top-6 h-[calc(100%-1.25rem)] w-0.5", done ? "bg-band-accent" : "bg-on-band/15")} />
              )}
              <span
                className={cn(
                  "relative flex size-6 shrink-0 items-center justify-center rounded-full border-2 animate-pop-in",
                  done && "border-band-accent bg-band-accent text-band",
                  current && "border-band-accent",
                  !done && !current && "border-on-band/25",
                )}
                style={{ animationDelay: `${1900 + step * 220}ms` }}
              >
                {done && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                {current && <span className="size-2 rounded-full bg-band-accent animate-pulse" />}
              </span>
              <span className={cn("text-sm", current ? "font-semibold text-on-band" : done ? "text-on-band" : "text-on-band-muted")}>{t(`status.${status}`)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Hero() {
  const { t } = useTranslation();
  const trust = [t("landing.trust1Title"), t("landing.trust2Title"), t("landing.trust3Title")];
  return (
    <section aria-labelledby="hero-title" className="intro-gated band relative isolate flex min-h-[calc(100svh-4rem)] overflow-hidden md:min-h-[calc(100svh-4.5rem)]">
      <CityMap stage className="absolute inset-0 -z-10 lg:start-[28%]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-band/40 via-band/70 to-band lg:bg-linear-to-r lg:from-band lg:via-band/85 lg:to-band/0 rtl:lg:bg-linear-to-l" />

      <div className="container-page grid w-full items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
        <div className="max-w-2xl space-y-8">
          <p className="label-style flex items-center gap-2 text-sm text-band-accent animate-rise-in" style={{ animationDelay: "200ms" }}>
            <span aria-hidden className="h-px w-8 bg-band-accent" />
            {t("landing.eyebrow")}
          </p>
          <MaskRise as="h1" id="hero-title" text={t("landing.title")} delay={350} className="text-[2.5rem] leading-[1.05] font-bold sm:text-6xl lg:text-7xl" />
          <p className="max-w-xl text-lg text-on-band-muted sm:text-xl animate-rise-in" style={{ animationDelay: "500ms" }}>
            {t("landing.subtitle")}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center animate-rise-in" style={{ animationDelay: "650ms" }}>
            <Link
              to="/report"
              className="lift inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-band-accent px-6 text-lg font-semibold text-band hover:brightness-110"
            >
              <Plus aria-hidden className="size-5" />
              {t("landing.ctaReport")}
            </Link>
            <Link
              to="/map"
              className="inline-flex min-h-13 items-center justify-center gap-2 rounded-xl border border-on-band/30 px-6 text-lg font-semibold transition-colors hover:border-on-band hover:bg-on-band/10"
            >
              <MapPinned aria-hidden className="size-5" />
              {t("landing.ctaMap")}
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-on-band/15 pt-6 text-sm text-on-band-muted animate-rise-in" style={{ animationDelay: "800ms" }}>
            {trust.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check aria-hidden className="size-4 text-band-accent" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden justify-end lg:flex">
          <DemoReportCard />
        </div>
      </div>

      <div aria-hidden className="absolute inset-x-0 bottom-5 hidden flex-col items-center gap-2 text-xs text-on-band-muted md:flex">
        <span className="label-style">{t("landing.scroll")}</span>
        <span className="h-8 w-px bg-on-band/50 animate-scroll-cue" />
      </div>
    </section>
  );
}

function CategoriesPreview() {
  const { t } = useTranslation();
  const format = useFormat();
  const reference = useReferenceData();
  if (!reference.data || reference.data.categories.length === 0) return null;
  return (
    <section aria-labelledby="categories-title" className="container-page py-20 sm:py-28">
      <SectionHeading id="categories-title" title={t("landing.categoriesTitle")} />
      <ul className="grid grid-cols-2 border-s border-t border-border sm:grid-cols-3 lg:grid-cols-4">
        {reference.data.categories.map((category, i) => (
          <Reveal as="li" key={category.id} delay={Math.min(i, 6) * 40} className="border-e border-b border-border">
            <Link to="/report" className="group flex h-full items-center gap-3 p-4 transition-colors hover:bg-surface sm:p-5">
              <CategoryIcon icon={category.icon} className="transition-colors group-hover:bg-primary group-hover:text-on-primary" />
              <span className="font-medium">{format.label(category.labels)}</span>
            </Link>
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
      <Hero />

      {/* Trust / privacy */}
      <section id="privacy" aria-labelledby="trust-title" className="border-b border-border bg-surface">
        <div className="container-page grid gap-10 py-14 lg:grid-cols-[1fr_3fr] lg:gap-16">
          <Reveal>
            <h2 id="trust-title" className="text-2xl font-bold sm:text-3xl">
              {t("landing.trustTitle")}
            </h2>
          </Reveal>
          <ul className="grid gap-px overflow-hidden bg-border sm:grid-cols-3">
            {trust.map((item, i) => (
              <Reveal as="li" key={item.title} delay={Math.min(i, 6) * 50} className="space-y-3 bg-surface py-6 first:pt-0 sm:px-6 sm:py-0 sm:first:ps-0">
                <item.icon aria-hidden className="size-6 text-primary" />
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="text-text-muted">{item.body}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-title" className="container-page py-20 sm:py-28">
        <SectionHeading id="features-title" eyebrow={t("common.appName")} title={t("landing.featuresTitle")} subtitle={t("landing.featuresSubtitle")} />
        <ul className="grid border-s border-t border-border sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, i) => (
            <Reveal as="li" key={feature.title} delay={Math.min(i, 6) * 50} className="border-e border-b border-border">
              <div className="group relative flex h-full flex-col gap-5 p-6 transition-colors duration-300 hover:bg-surface sm:p-7">
                <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-primary transition-transform duration-300 group-hover:scale-x-100 rtl:origin-right" />
                <div className="flex items-start justify-between">
                  <feature.icon aria-hidden className="size-7 text-primary" />
                  <span aria-hidden className="label-style text-sm text-text-muted">
                    {index(i + 1)}
                  </span>
                </div>
                <h3 className="text-xl font-semibold">{feature.title}</h3>
                <p className="text-text-muted">{feature.body}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how-it-works" aria-labelledby="how-title" className="border-y border-border bg-surface">
        <div className="container-page py-20 sm:py-28">
          <SectionHeading id="how-title" title={t("landing.howTitle")} subtitle={t("landing.howSubtitle")} />
          <ol className="grid gap-10 md:grid-cols-3 md:gap-0">
            {steps.map((step, i) => (
              <Reveal as="li" key={step.title} delay={Math.min(i, 6) * 60} className="relative md:pe-10">
                <div className="mb-6 flex items-center gap-4">
                  <span className="text-6xl leading-none font-bold text-primary tabular-nums sm:text-7xl">{index(i + 1)}</span>
                  {i < steps.length - 1 && <span aria-hidden className="hidden h-px flex-1 bg-border-strong md:block" />}
                </div>
                <h3 className="flex items-center gap-2 text-2xl font-semibold">
                  <step.icon aria-hidden className="size-6 text-primary" />
                  {step.title}
                </h3>
                <p className="mt-2 max-w-xs text-text-muted">{step.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {supabase && <CategoriesPreview />}

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-title" className="container-page py-20 sm:py-28">
        <div className="grid gap-10 border-t border-text pt-6 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <Reveal className="space-y-3">
            <h2 id="faq-title" className="text-3xl font-bold sm:text-5xl">
              {t("landing.faqTitle")}
            </h2>
          </Reveal>
          <Reveal className="border-t border-border">
            {faqIds.map((id) => (
              <details key={id} className="group border-b border-border">
                <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 py-5 text-lg font-semibold transition-colors hover:text-primary">
                  <span className="flex gap-4">
                    <span aria-hidden className="label-style pt-1 text-sm text-text-muted">
                      {index(id)}
                    </span>
                    {t(`landing.faq${id}Q`)}
                  </span>
                  <Plus aria-hidden className="size-5 shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-45" />
                </summary>
                <div className="details-body pb-6 ps-10 text-text-muted">
                  <p>{t(`landing.faq${id}A`)}</p>
                </div>
              </details>
            ))}
            <Link to="/faq" className="link-underline mt-6 inline-flex min-h-11 items-center gap-2 font-semibold">
              {t("faq.allQuestions")}
              <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Final CTA */}
      <section aria-labelledby="final-title" className="bg-primary text-on-primary">
        <Reveal className="container-page flex flex-col items-start gap-8 py-20 sm:py-24 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="final-title" className="max-w-3xl text-4xl font-bold sm:text-6xl">
            {t("landing.finalTitle")}
          </h2>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ButtonLink to="/report" size="lg" variant="secondary" className="border-transparent">
              {t("landing.ctaReport")}
              <ArrowRight aria-hidden className="size-5 rtl:-scale-x-100" />
            </ButtonLink>
            <Link to="/map" className="link-underline inline-flex min-h-11 items-center font-semibold">
              {t("landing.finalLink")}
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
