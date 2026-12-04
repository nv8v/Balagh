import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    if (typeof title === "string") document.title = `${title} · ${t("common.appName")}`;
  }, [title, t]);

  return (
    <div className="flex flex-col gap-4 py-6 animate-fade-rise sm:flex-row sm:items-end sm:justify-between sm:py-10">
      <div className="space-y-2">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        {description && <p className="max-w-2xl text-lg text-text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
