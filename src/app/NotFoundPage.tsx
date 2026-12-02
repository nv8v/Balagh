import { useTranslation } from "react-i18next";
import { ButtonLink } from "@/shared/ui/Button";

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="container-page flex max-w-xl flex-col items-center gap-4 py-20 text-center">
      <p className="font-mono text-5xl font-bold text-primary">404</p>
      <h1 className="text-2xl font-bold">{t("notFound.title")}</h1>
      <p className="text-text-muted">{t("notFound.body")}</p>
      <ButtonLink to="/">{t("notFound.home")}</ButtonLink>
    </div>
  );
}
