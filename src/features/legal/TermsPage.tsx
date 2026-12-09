import { useTranslation } from "react-i18next";
import { useLegalContent } from "@/content/legal";
import { ErrorState, LoadingState } from "@/shared/ui/States";
import { LegalDocument } from "./LegalDocument";

export default function TermsPage() {
  const { t } = useTranslation();
  const content = useLegalContent();
  if (content.isPending) return <LoadingState label={t("legal.termsTitle")} />;
  if (content.isError) return <ErrorState error={content.error} onRetry={() => void content.refetch()} />;
  return <LegalDocument text={content.data.terms} draftNotice={content.data.draftNotice} contentsLabel={content.data.contentsLabel} />;
}
