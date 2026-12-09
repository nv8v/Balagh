import { useTranslation } from "react-i18next";
import { Link } from "react-router";

/** Opens the relevant privacy section in a new tab so the report draft in progress is not lost. */
export function PrivacyNoticeLink({ section }: { section: "photos-location" | "public" }) {
  const { t } = useTranslation();
  return (
    <Link to={`/privacy#${section}`} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
      {t("consent.privacyLink")}
      <span className="sr-only">{` ${t("common.opensNewTab")}`}</span>
    </Link>
  );
}
