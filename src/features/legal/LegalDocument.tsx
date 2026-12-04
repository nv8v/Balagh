import { useTranslation } from "react-i18next";
import { site } from "@/app/site";
import { useFormat } from "@/i18n/formatting";
import { PageHeader } from "@/shared/ui/PageHeader";

export function LegalDocument({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: { title: string; body: string }[];
}) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <div className="container-page max-w-3xl pb-16">
      <PageHeader eyebrow={t("footer.legal")} title={title} description={intro} />
      <p className="label-style border-y border-border py-3 text-xs text-text-muted">{t("legal.updated", { date: format.date(site.legalUpdated) })}</p>
      <ol className="divide-y divide-border">
        {sections.map((section, index) => (
          <li key={section.title} className="grid gap-2 py-8 animate-fade-rise sm:grid-cols-[4rem_1fr]" style={{ animationDelay: `${index * 60}ms` }}>
            <span aria-hidden className="font-mono text-sm font-medium text-primary tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="space-y-2">
              <h2 className="text-xl font-bold">{section.title}</h2>
              <p className="leading-relaxed text-text-muted">{section.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
