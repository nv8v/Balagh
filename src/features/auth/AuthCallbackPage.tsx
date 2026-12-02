import { useTranslation } from "react-i18next";
import { Navigate } from "react-router";
import { Alert } from "@/shared/ui/Alert";
import { ButtonLink } from "@/shared/ui/Button";
import { LoadingState } from "@/shared/ui/States";
import { useAuth } from "./AuthProvider";

/** Landing page for email confirmation and magic links; supabase-js exchanges the code automatically. */
export default function AuthCallbackPage() {
  const { t } = useTranslation();
  const { session, loading } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const failed = params.has("error") || params.has("error_description");

  if (session) return <Navigate to="/my-reports" replace />;
  if (loading && !failed) return <LoadingState label={t("auth.completing")} />;
  return (
    <div className="container-page max-w-md space-y-4 py-12">
      <Alert tone="danger" title={t("auth.callbackFailedTitle")}>
        {t("auth.callbackFailedBody")}
      </Alert>
      <ButtonLink to="/auth/sign-in">{t("auth.signIn")}</ButtonLink>
    </div>
  );
}
