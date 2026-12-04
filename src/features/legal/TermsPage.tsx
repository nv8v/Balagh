import { useTranslation } from "react-i18next";
import { LegalDocument } from "./LegalDocument";

export default function TermsPage() {
  const { t } = useTranslation();
  return (
    <LegalDocument
      title={t("legal.termsTitle")}
      intro={t("legal.termsIntro")}
      sections={[
        { title: t("legal.t1Title"), body: t("legal.t1Body") },
        { title: t("legal.t2Title"), body: t("legal.t2Body") },
        { title: t("legal.t3Title"), body: t("legal.t3Body") },
        { title: t("legal.t4Title"), body: t("legal.t4Body") },
        { title: t("legal.t5Title"), body: t("legal.t5Body") },
      ]}
    />
  );
}
