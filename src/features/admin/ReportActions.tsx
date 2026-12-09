import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { ReportStatus } from "@/data/database.types";
import type { ReferenceData } from "@/data/reference";
import { useTransitionReport, useUpdateAssignment, type ReportDetail } from "@/data/reports";
import { errorMessageKey } from "@/domain/errors";
import { limits } from "@/domain/limits";
import { rejectionSchema } from "@/domain/report-schema";
import { nextStatuses } from "@/domain/status";
import { useAuth } from "@/features/auth/AuthProvider";
import { useFormat } from "@/i18n/formatting";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Field, Select, Textarea, describedBy } from "@/shared/ui/Field";
import { useToast } from "@/shared/ui/Toast";

export function StatusActions({ report }: { report: ReportDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const transition = useTransitionReport();
  const [note, setNote] = useState("");
  const [internal, setInternal] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const options = nextStatuses(report.status);
  const forward = options.filter((status) => status !== "rejected");

  const rejectForm = useForm<{ reason: string }>({ resolver: zodResolver(rejectionSchema), defaultValues: { reason: "" } });
  const reasonError = rejectForm.formState.errors.reason?.message;

  async function move(to: ReportStatus, rejectionReason?: string) {
    try {
      await transition.mutateAsync({ reportId: report.id, to, note, internal, rejectionReason });
      toast(t("admin.detail.statusChanged", { status: t(`status.${to}`) }));
      setNote("");
      setInternal(false);
      setRejecting(false);
      rejectForm.reset();
    } catch (error) {
      toast(t(errorMessageKey(error)), "danger");
    }
  }

  if (options.length === 0) return <p className="text-sm text-text-muted">{t("admin.detail.terminal")}</p>;

  return (
    <div className="space-y-4">
      <Field id="transition-note" label={t("admin.detail.note")} optionalLabel={t("common.optional")} hint={t("admin.detail.noteHint")}>
        <Textarea
          id="transition-note"
          value={note}
          maxLength={limits.noteMax}
          onChange={(event) => setNote(event.target.value)}
          dir="auto"
          className="min-h-24"
          aria-describedby={describedBy("transition-note", { hint: true })}
        />
      </Field>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1 transition-colors hover:bg-surface-muted">
        <input type="checkbox" checked={internal} onChange={(event) => setInternal(event.target.checked)} className="size-5 accent-primary" />
        <span>{t("admin.detail.internal")}</span>
      </label>
      <div className="flex flex-wrap gap-2">
        {forward.map((status) => (
          <Button key={status} disabled={transition.isPending} onClick={() => void move(status)}>
            {transition.isPending && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
            {t(`admin.detail.moveTo_${status}`)}
          </Button>
        ))}
        {options.includes("rejected") && (
          <Button variant="danger" disabled={transition.isPending} onClick={() => setRejecting(true)}>
            {t("admin.detail.reject")}
          </Button>
        )}
      </div>

      <Dialog open={rejecting} onClose={() => setRejecting(false)} title={t("admin.detail.rejectTitle")} closeOnBackdrop={false}>
        <form onSubmit={rejectForm.handleSubmit(({ reason }) => move("rejected", reason))} noValidate className="space-y-4">
          <p className="text-text-muted">{t("admin.detail.rejectBody")}</p>
          <Field id="reject-reason" label={t("admin.detail.rejectReason")} hint={t("admin.detail.rejectReasonHint")} error={reasonError ? t(reasonError) : undefined}>
            <Textarea
              id="reject-reason"
              dir="auto"
              maxLength={limits.rejectionReasonMax}
              aria-invalid={Boolean(reasonError)}
              aria-describedby={describedBy("reject-reason", { hint: true, error: reasonError })}
              {...rejectForm.register("reason")}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejecting(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="danger" disabled={transition.isPending}>
              {t("admin.detail.confirmReject")}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function AssignmentForm({ report, reference }: { report: ReportDetail; reference: ReferenceData }) {
  const { t } = useTranslation();
  const format = useFormat();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const update = useUpdateAssignment();
  const [categoryId, setCategoryId] = useState(report.category_id);
  const [departmentId, setDepartmentId] = useState(report.department_id ?? "");
  const [isPublic, setIsPublic] = useState(report.is_public);

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        try {
          await update.mutateAsync({ reportId: report.id, categoryId, departmentId: departmentId || null, isPublic });
          toast(t("admin.detail.assignmentSaved"));
        } catch (error) {
          toast(t(errorMessageKey(error)), "danger");
        }
      }}
      className="space-y-4"
    >
      <Field id="assign-category" label={t("filters.category")}>
        <Select id="assign-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          {reference.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {format.label(category.labels)}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="assign-department" label={t("filters.department")} hint={isAdmin ? undefined : t("admin.detail.departmentAdminOnly")}>
        <Select
          id="assign-department"
          value={departmentId}
          disabled={!isAdmin}
          onChange={(event) => setDepartmentId(event.target.value)}
          aria-describedby={describedBy("assign-department", { hint: !isAdmin })}
        >
          <option value="">{t("reportDetail.unassigned")}</option>
          {reference.departments.map((department) => (
            <option key={department.id} value={department.id}>
              {format.label(department.labels)}
            </option>
          ))}
        </Select>
      </Field>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1 transition-colors hover:bg-surface-muted">
        <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} className="size-5 accent-primary" />
        <span>{t("admin.detail.showOnPublicMap")}</span>
      </label>
      <Button type="submit" variant="secondary" disabled={update.isPending}>
        {t("admin.detail.saveAssignment")}
      </Button>
    </form>
  );
}
