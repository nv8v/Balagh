import { ArrowRight, ListChecks, Phone, Plus, Siren } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { emergencyNumbers, site } from "@/app/site";
import { supabase } from "@/data/supabase";
import { ButtonLink, buttonClasses } from "@/shared/ui/Button";
import { GithubMark } from "@/shared/ui/GithubMark";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ContactForm } from "./ContactForm";

function Channel({ icon, title, body, action, index }: { icon: ReactNode; title: string; body: string; action: ReactNode; index: number }) {
  return (
    <li className="flex flex-col gap-4 bg-surface p-6 animate-fade-rise sm:p-8" style={{ animationDelay: `${index * 60}ms` }}>
      <span className="flex size-11 items-center justify-center rounded-lg bg-accent text-on-accent">{icon}</span>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="flex-1 text-text-muted">{body}</p>
      <div>{action}</div>
    </li>
  );
}

export default function ContactPage() {
  const { t } = useTranslation();
  return (
    <div className="container-page pb-16">
      <PageHeader title={t("contact.title")} description={t("contact.subtitle")} />
      <ul className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
        <Channel
          index={0}
          icon={<Plus aria-hidden className="size-5" />}
          title={t("contact.reportTitle")}
          body={t("contact.reportBody")}
          action={
            <ButtonLink to="/report">
              {t("nav.report")}
              <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
            </ButtonLink>
          }
        />
        <Channel
          index={1}
          icon={<ListChecks aria-hidden className="size-5" />}
          title={t("contact.followTitle")}
          body={t("contact.followBody")}
          action={
            <ButtonLink to="/my-reports" variant="secondary">
              {t("nav.myReports")}
            </ButtonLink>
          }
        />
        <Channel
          index={2}
          icon={<GithubMark />}
          title={t("contact.projectTitle")}
          body={t("contact.projectBody")}
          action={
            <a href={site.issuesUrl} target="_blank" rel="noreferrer" className={buttonClasses({ variant: "secondary" })}>
              {t("contact.projectCta")}
            </a>
          }
        />
      </ul>

      {supabase && <ContactForm />}

      <section aria-labelledby="emergency" className="mt-10 rounded-xl border-s-4 border-danger bg-danger-bg p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <Siren aria-hidden className="mt-1 size-6 shrink-0 text-danger" />
          <div className="space-y-2">
            <h2 id="emergency" className="text-xl font-bold">
              {t("contact.emergencyTitle")}
            </h2>
            <p className="text-text">{t("contact.emergencyBody")}</p>
          </div>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {emergencyNumbers.map((entry) => (
            <li key={entry.number}>
              <a
                href={`tel:${entry.number}`}
                className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-danger"
              >
                <Phone aria-hidden className="size-5 text-danger" />
                <span className="flex flex-col">
                  <span className="font-mono text-2xl font-bold text-text tabular-nums">
                    {entry.number}
                  </span>
                  <span className="text-sm text-text-muted">{t(entry.labelKey)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
