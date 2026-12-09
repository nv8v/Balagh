import { Download, LoaderCircle, LogIn, RotateCcw, Trash2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { LanguageOptions, ThemeOptions } from "@/app/layout/PreferenceControls";
import { FunctionError, useDeleteMyAccount, useExportMyData, useSetEmailNotifications } from "@/data/account";
import { supabase } from "@/data/supabase";
import { errorMessageKey } from "@/domain/errors";
import { useAuth } from "@/features/auth/AuthProvider";
import { useHelpCardDismissed } from "@/features/report-submit/helpCardStorage";
import { Alert } from "@/shared/ui/Alert";
import { Button, ButtonLink } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { PageHeader } from "@/shared/ui/PageHeader";
import { useToast } from "@/shared/ui/Toast";

export function SettingsSection({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="text-xl font-bold">
          {title}
        </h2>
        {description && <p className="text-text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const confirmId = useId();
  const [confirmed, setConfirmed] = useState(false);
  const deletion = useDeleteMyAccount();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const code = deletion.error instanceof FunctionError ? deletion.error.code : deletion.error ? "deletion_failed" : null;

  async function remove() {
    try {
      await deletion.mutateAsync();
    } catch {
      return;
    }
    await signOut();
    toast(t("settings.deleted"));
    navigate("/", { replace: true });
  }

  async function signInAgain() {
    await signOut();
    navigate("/auth/sign-in", { state: { from: "/settings" } });
  }

  return (
    <Dialog open={open} onClose={onClose} title={t("settings.deleteDialogTitle")}>
      <ul className="list-disc space-y-2 ps-5 text-text-muted marker:text-primary">
        <li>{t("settings.deleteWhatGoes")}</li>
        <li>{t("settings.deleteWhatStays")}</li>
        <li>{t("settings.deleteFinal")}</li>
      </ul>
      <label htmlFor={confirmId} className="flex min-h-11 cursor-pointer items-start gap-3 font-medium">
        <input
          id={confirmId}
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-1 size-5 shrink-0 accent-danger"
        />
        <span>{t("settings.deleteConfirm")}</span>
      </label>
      {code === "reauthentication_required" && (
        <Alert tone="warning">
          <p>{t("settings.deleteReauth")}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => void signInAgain()}>
            <LogIn aria-hidden className="size-4 rtl:-scale-x-100" />
            {t("settings.deleteReauthAction")}
          </Button>
        </Alert>
      )}
      {code === "staff_account" && <Alert tone="warning">{t("settings.deleteStaff")}</Alert>}
      {code && code !== "reauthentication_required" && code !== "staff_account" && <Alert tone="danger">{t("settings.deleteFailed")}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button variant="danger" disabled={!confirmed || deletion.isPending} aria-busy={deletion.isPending} onClick={() => void remove()}>
          {deletion.isPending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Trash2 aria-hidden className="size-5" />}
          {t("settings.deleteSubmit")}
        </Button>
      </div>
    </Dialog>
  );
}

function DataSection() {
  const { t } = useTranslation();
  const { session, profile, isStaff } = useAuth();
  const exporter = useExportMyData();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);

  if (!supabase) return null;
  return (
    <SettingsSection id="data" title={t("settings.dataTitle")} description={t("settings.dataBody")}>
      {!session ? (
        <div className="space-y-3">
          <p>{t("settings.dataSignedOut")}</p>
          <ButtonLink to="/auth/sign-in" state={{ from: "/settings" }} variant="secondary">
            <LogIn aria-hidden className="size-5 rtl:-scale-x-100" />
            {t("auth.signIn")}
          </ButtonLink>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h3 className="font-semibold">{t("settings.exportTitle")}</h3>
            <p className="text-sm text-text-muted">{t("settings.exportBody")}</p>
            <Button
              variant="secondary"
              disabled={exporter.isPending}
              aria-busy={exporter.isPending}
              onClick={() => exporter.mutate(undefined, { onSuccess: () => toast(t("settings.exportDone")) })}
            >
              {exporter.isPending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Download aria-hidden className="size-5" />}
              {t("settings.exportAction")}
            </Button>
            {exporter.isError && <Alert tone="danger">{t(errorMessageKey(exporter.error))}</Alert>}
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">{t("settings.deleteTitle")}</h3>
            <p className="text-sm text-text-muted">{t("settings.deleteBody")}</p>
            {isStaff ? (
              <p className="text-sm font-medium">{t("settings.deleteStaff")}</p>
            ) : (
              <Button variant="danger" onClick={() => setDeleting(true)} disabled={!profile}>
                <Trash2 aria-hidden className="size-5" />
                {t("settings.deleteAction")}
              </Button>
            )}
          </div>
        </div>
      )}
      <p className="text-sm">
        <Link to="/privacy#rights" className="link-underline font-medium">
          {t("settings.privacyLink")}
        </Link>
      </p>
      {session && !isStaff && <DeleteAccountDialog open={deleting} onClose={() => setDeleting(false)} />}
    </SettingsSection>
  );
}

function NotificationsSection() {
  const { t } = useTranslation();
  const switchId = useId();
  const { session, profile } = useAuth();
  const update = useSetEmailNotifications(profile?.id);
  const toast = useToast();

  if (!supabase) return null;
  const enabled = (update.isPending ? update.variables : profile?.email_notifications) ?? false;
  return (
    <SettingsSection id="notifications" title={t("settings.notificationsTitle")} description={t("settings.notificationsBody")}>
      {!session ? (
        <p>{t("settings.notificationsSignedOut")}</p>
      ) : (
        <div className="space-y-3">
          <label htmlFor={switchId} className="flex min-h-11 cursor-pointer items-start gap-3 font-medium">
            <input
              id={switchId}
              type="checkbox"
              role="switch"
              checked={enabled}
              disabled={!profile || update.isPending}
              aria-describedby={`${switchId}-hint`}
              onChange={(event) =>
                update.mutate(event.target.checked, {
                  onSuccess: (_, value) => toast(t(value ? "settings.notificationsOn" : "settings.notificationsOff")),
                })
              }
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <span>{t("settings.notificationsLabel")}</span>
          </label>
          <p id={`${switchId}-hint`} className="text-sm text-text-muted">
            {t("settings.notificationsHint")}
          </p>
          {update.isError && <Alert tone="danger">{t(errorMessageKey(update.error))}</Alert>}
        </div>
      )}
    </SettingsSection>
  );
}

function HelpSection() {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useHelpCardDismissed();
  return (
    <SettingsSection id="help" title={t("settings.helpTitle")} description={t("settings.helpBody")}>
      <div className="flex flex-wrap items-center gap-3">
        <p aria-live="polite" className="text-sm font-medium">
          {dismissed ? t("settings.helpHidden") : t("settings.helpShown")}
        </p>
        {dismissed && (
          <Button variant="secondary" size="sm" onClick={() => setDismissed(false)}>
            <RotateCcw aria-hidden className="size-4" />
            {t("settings.helpShow")}
          </Button>
        )}
      </div>
    </SettingsSection>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const name = useId();
  return (
    <div className="container-page max-w-4xl space-y-6 pb-16">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      <SettingsSection id="preferences" title={t("settings.preferencesTitle")}>
        <LanguageOptions name={name} columns={3} />
        <ThemeOptions name={name} />
      </SettingsSection>
      <NotificationsSection />
      <HelpSection />
      <DataSection />
    </div>
  );
}
