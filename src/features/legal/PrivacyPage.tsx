import { useTranslation } from "react-i18next";
import { LegalDocument } from "./LegalDocument";

export default function PrivacyPage() {
  const { t } = useTranslation();
  return (
    <LegalDocument
      title={t("legal.privacyTitle")}
      intro={t("legal.privacyIntro")}
      sections={[
        { title: t("legal.p1Title"), body: t("legal.p1Body") },
        { title: t("legal.p2Title"), body: t("legal.p2Body") },
        { title: t("legal.p3Title"), body: t("legal.p3Body") },
        { title: t("legal.p4Title"), body: t("legal.p4Body") },
        { title: t("legal.p5Title"), body: t("legal.p5Body") },
      ]}
    />
  );
}
