import { TriangleAlert } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { site } from "@/app/site";
import type { LegalText } from "@/content/legal/types";
import { useFormat } from "@/i18n/formatting";
import { PageHeader } from "@/shared/ui/PageHeader";

/** Scrolls to /privacy#storage style anchors once the lazily loaded text is on the page. */
function useHashTarget() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [hash]);
}

export function LegalDocument({
  text,
  draftNotice,
  contentsLabel,
  appendix,
}: {
  text: LegalText;
  draftNotice: string;
  contentsLabel: string;
  /** Extra numbered section rendered after the text (the retention table on the privacy page). */
  appendix?: { id: string; title: string; body: ReactNode };
}) {
  const { t } = useTranslation();
  const format = useFormat();
  useHashTarget();
  const entries = [...text.sections.map((section) => ({ id: section.id, title: section.title })), ...(appendix ? [appendix] : [])];

  return (
    <div className="container-page max-w-3xl pb-16">
      <PageHeader eyebrow={t("footer.legal")} title={text.title} description={text.intro} />
      <p role="note" className="mb-4 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-bg p-3 text-sm text-warning">
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{draftNotice}</span>
      </p>
      <p className="label-style border-y border-border py-3 text-xs text-text-muted">{t("legal.updated", { date: format.date(site.legalUpdated) })}</p>

      <nav aria-labelledby="legal-contents" className="border-b border-border py-6">
        <h2 id="legal-contents" className="mb-3 text-sm font-semibold text-text-muted">
          {contentsLabel}
        </h2>
        <ol className="grid gap-1 sm:grid-cols-2">
          {entries.map((entry, index) => (
            <li key={entry.id}>
              <a href={`#${entry.id}`} className="link-underline inline-flex min-h-11 items-center gap-3 font-medium">
                <span aria-hidden className="font-mono text-sm text-primary tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {entry.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <ol className="divide-y divide-border">
        {text.sections.map((section, index) => (
          <li key={section.id} id={section.id} className="grid scroll-mt-24 gap-2 py-8 sm:grid-cols-[4rem_1fr]">
            <span aria-hidden className="font-mono text-sm font-medium text-primary tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="space-y-3">
              <h2 className="text-xl font-bold">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="leading-relaxed text-text-muted">
                  {paragraph}
                </p>
              ))}
              {section.items && (
                <ul className="list-disc space-y-1.5 ps-5 leading-relaxed text-text-muted marker:text-primary">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
        {appendix && (
          <li id={appendix.id} className="grid scroll-mt-24 gap-2 py-8 sm:grid-cols-[4rem_1fr]">
            <span aria-hidden className="font-mono text-sm font-medium text-primary tabular-nums">
              {String(text.sections.length + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 space-y-3">
              <h2 className="text-xl font-bold">{appendix.title}</h2>
              {appendix.body}
            </div>
          </li>
        )}
      </ol>
    </div>
  );
}
