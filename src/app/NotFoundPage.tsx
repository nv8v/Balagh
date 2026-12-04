import { MapPinOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ButtonLink } from "@/shared/ui/Button";

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="container-page flex max-w-xl flex-col items-center gap-4 py-20 text-center animate-fade-rise">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-accent text-on-accent">
        <MapPinOff aria-hidden className="size-8" />
      </span>
      <p className="font-mono text-6xl font-bold text-primary">404</p>
      <h1 className="text-3xl font-bold">{t("notFound.title")}</h1>
      <p className="text-lg text-text-muted">{t("notFound.body")}</p>
      <ButtonLink to="/" size="lg">
        {t("notFound.home")}
      </ButtonLink>
    </div>
  );
}
