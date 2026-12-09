import { ArrowRight, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ButtonLink } from "@/shared/ui/Button";
import { PageHeader } from "@/shared/ui/PageHeader";

/** [question, answer] keys: the six landing-page questions keep their keys, the others live under "faq.". */
const groups = [
  {
    id: "reporting",
    title: "faq.groupReporting",
    questions: [
      ["landing.faq1Q", "landing.faq1A"],
      ["landing.faq3Q", "landing.faq3A"],
      ["landing.faq5Q", "landing.faq5A"],
      ["faq.notPostQ", "faq.notPostA"],
    ],
  },
  {
    id: "privacy",
    title: "faq.groupPrivacy",
    questions: [
      ["landing.faq2Q", "landing.faq2A"],
      ["landing.faq4Q", "landing.faq4A"],
      ["faq.locationQ", "faq.locationA"],
      ["faq.dataQ", "faq.dataA"],
    ],
  },
  {
    id: "follow",
    title: "faq.groupFollow",
    questions: [
      ["landing.faq6Q", "landing.faq6A"],
      ["faq.emailsQ", "faq.emailsA"],
    ],
  },
  {
    id: "help",
    title: "faq.groupHelp",
    questions: [
      ["faq.languagesQ", "faq.languagesA"],
      ["faq.contactQ", "faq.contactA"],
    ],
  },
] as const;

function FaqJsonLd() {
  const { t } = useTranslation();
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((group) =>
      group.questions.map(([question, answer]) => ({ "@type": "Question", name: t(question), acceptedAnswer: { "@type": "Answer", text: t(answer) } })),
    ),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export default function FaqPage() {
  const { t } = useTranslation();
  return (
    <div className="container-page max-w-4xl pb-16">
      <FaqJsonLd />
      <PageHeader title={t("landing.faqTitle")} description={t("faq.description")} />
      <nav aria-labelledby="faq-groups" className="mb-8">
        <h2 id="faq-groups" className="sr-only">
          {t("faq.topics")}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <li key={group.id}>
              <a href={`#${group.id}`} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 font-medium transition-colors hover:border-border-strong hover:bg-surface-muted">
                {t(group.title)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="space-y-12">
        {groups.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-24">
            <h2 id={`${group.id}-title`} className="mb-2 text-2xl font-bold">
              {t(group.title)}
            </h2>
            <div className="border-t border-border">
              {group.questions.map(([question, answer]) => (
                <details key={question} className="group border-b border-border">
                  <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-4 py-5 text-lg font-semibold transition-colors hover:text-primary">
                    {t(question)}
                    <Plus aria-hidden className="size-5 shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-45" />
                  </summary>
                  <div className="details-body pb-6 text-text-muted">
                    <p>{t(answer)}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
      <section aria-labelledby="faq-more" className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="faq-more" className="text-xl font-bold">
          {t("faq.stillQuestion")}
        </h2>
        <ButtonLink to="/contact" variant="secondary">
          {t("faq.contactCta")}
          <ArrowRight aria-hidden className="size-4 rtl:-scale-x-100" />
        </ButtonLink>
      </section>
    </div>
  );
}
