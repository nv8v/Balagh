import { useTranslation } from "react-i18next";
import { useLegalContent } from "@/content/legal";
import type { LegalContent } from "@/content/legal/types";
import { ErrorState, LoadingState } from "@/shared/ui/States";
import { LegalDocument } from "./LegalDocument";

function RetentionTable({ retention }: { retention: LegalContent["retention"] }) {
  return (
    <>
      <p className="leading-relaxed text-text-muted">{retention.intro}</p>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[36rem] text-sm">
          <caption className="sr-only">{retention.title}</caption>
          <thead className="bg-surface-muted text-text-muted">
            <tr>
              <th scope="col" className="px-3 py-2.5 text-start font-semibold">
                {retention.columns.data}
              </th>
              <th scope="col" className="px-3 py-2.5 text-start font-semibold">
                {retention.columns.period}
              </th>
              <th scope="col" className="px-3 py-2.5 text-start font-semibold">
                {retention.columns.note}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {retention.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="px-3 py-2.5 text-start font-medium">
                  {row.data}
                </th>
                <td className="px-3 py-2.5">{row.period}</td>
                <td className="px-3 py-2.5 text-text-muted">{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function PrivacyPage() {
  const { t } = useTranslation();
  const content = useLegalContent();
  if (content.isPending) return <LoadingState label={t("legal.privacyTitle")} />;
  if (content.isError) return <ErrorState error={content.error} onRetry={() => void content.refetch()} />;
  const legal = content.data;
  return (
    <LegalDocument
      text={legal.privacy}
      draftNotice={legal.draftNotice}
      contentsLabel={legal.contentsLabel}
      appendix={{ id: "retention", title: legal.retention.title, body: <RetentionTable retention={legal.retention} /> }}
    />
  );
}
