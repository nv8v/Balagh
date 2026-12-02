import { Settings2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabaseEnv } from "@/config/env";
import { Alert } from "@/shared/ui/Alert";
import { Card } from "@/shared/ui/Card";

/** Shown instead of data pages when the Supabase environment variables are missing or unsafe. */
export function SetupRequired() {
  const { t } = useTranslation();
  const privileged = "problem" in supabaseEnv && supabaseEnv.problem === "privileged_key";
  return (
    <div className="container-page max-w-2xl py-12">
      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-on-accent">
            <Settings2 aria-hidden className="size-5" />
          </span>
          <h1 className="text-xl font-bold">{t("setup.title")}</h1>
        </div>
        {privileged ? <Alert tone="danger">{t("setup.privilegedKey")}</Alert> : <p className="text-text-muted">{t("setup.body")}</p>}
        <pre dir="ltr" className="overflow-x-auto rounded-xl bg-surface-muted p-4 text-start text-sm">
          {"VITE_SUPABASE_URL=https://<project>.supabase.co\nVITE_SUPABASE_ANON_KEY=<anon key>"}
        </pre>
        <p className="text-sm text-text-muted">{t("setup.docs")}</p>
      </Card>
    </div>
  );
}
