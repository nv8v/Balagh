import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/data/supabase";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Field, Input } from "@/shared/ui/Field";
import { LoadingState } from "@/shared/ui/States";
import { useAuth } from "./AuthProvider";

type MfaStatus = { state: "ok" } | { state: "challenge"; factorId: string } | { state: "enroll" };

/**
 * Staff pages need an aal2 (TOTP) session once a factor is enrolled, or for everyone when
 * staff_mfa_required is on. The database applies the same rule through current_app_role();
 * this gate only spares staff the empty pages they would otherwise see.
 */
async function loadMfaStatus(): Promise<MfaStatus> {
  const client = supabase!;
  const [assurance, policy] = await Promise.all([client.auth.mfa.getAuthenticatorAssuranceLevel(), client.rpc("security_policy")]);
  if (assurance.error) throw assurance.error;
  if (assurance.data.currentLevel === "aal2") return { state: "ok" };
  const factors = await client.auth.mfa.listFactors();
  if (factors.error) throw factors.error;
  const verified = factors.data.all.find((factor) => factor.factor_type === "totp" && factor.status === "verified");
  if (verified) return { state: "challenge", factorId: verified.id };
  const required = (policy.data as { staff_mfa_required?: boolean } | null)?.staff_mfa_required === true;
  return required ? { state: "enroll" } : { state: "ok" };
}

export function StaffMfaGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const status = useQuery({
    queryKey: ["mfa-status", session?.user.id],
    enabled: Boolean(supabase && session),
    queryFn: loadMfaStatus,
    staleTime: 60_000,
  });

  if (status.isPending) return <LoadingState />;
  if (status.isError) {
    return (
      <div className="container-page max-w-md py-10">
        <Alert tone="danger" title={t("mfa.title")}>
          {t("mfa.error")}
        </Alert>
        <Button className="mt-4" variant="secondary" onClick={() => void status.refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  if (status.data.state === "ok") return children;
  return <MfaPrompt status={status.data} />;
}

function MfaPrompt({ status }: { status: Exclude<MfaStatus, { state: "ok" }> }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [enrollment, setEnrollment] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const factorId = status.state === "challenge" ? status.factorId : enrollment?.factorId;

  async function startEnrollment() {
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    try {
      const existing = await supabase.auth.mfa.listFactors();
      for (const factor of existing.data?.all ?? []) {
        if (factor.factor_type === "totp" && factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Balagh ${new Date().toISOString().slice(0, 10)}` });
      if (enrollError) throw enrollError;
      setEnrollment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch {
      setError(t("mfa.error"));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !factorId || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
      if (verifyError) throw verifyError;
      setCode("");
      // Every staff query must run again with the aal2 token.
      await queryClient.invalidateQueries();
    } catch {
      setError(t("mfa.invalidCode"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page flex max-w-md flex-col py-10 sm:py-14">
      <Card className="space-y-6 p-6 shadow-pop animate-rise-in sm:p-8">
        <div className="space-y-3 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-on-accent">
            <ShieldCheck aria-hidden className="size-6" />
          </span>
          <h1 className="text-2xl font-bold sm:text-3xl">{t("mfa.title")}</h1>
          <p className="text-text-muted">{status.state === "challenge" ? t("mfa.challengeIntro") : t("mfa.enrollIntro")}</p>
        </div>

        {error && <Alert tone="danger">{error}</Alert>}

        {status.state === "enroll" && !enrollment ? (
          <Button size="lg" block disabled={busy} onClick={() => void startEnrollment()}>
            {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
            {t("mfa.enrollStart")}
          </Button>
        ) : (
          <form onSubmit={verify} className="space-y-4">
            {enrollment && (
              <div className="space-y-3">
                <img src={enrollment.qr} alt={t("mfa.qrAlt")} className="mx-auto size-48 rounded-lg bg-surface p-2" />
                <p className="text-sm text-text-muted">{t("mfa.secretLabel")}</p>
                <p dir="ltr" className="select-all break-all rounded-lg bg-surface-muted p-3 text-center font-mono text-sm">
                  {enrollment.secret}
                </p>
              </div>
            )}
            <Field id="mfa-code" label={t("mfa.codeLabel")}>
              <Input
                id="mfa-code"
                name="one-time-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                dir="ltr"
                required
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              />
            </Field>
            <Button type="submit" size="lg" block disabled={busy || code.length !== 6}>
              {busy && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
              {busy ? t("common.loading") : t("mfa.verify")}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
