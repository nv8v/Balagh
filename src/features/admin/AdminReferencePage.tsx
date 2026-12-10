import { LoaderCircle, Pencil, Plus, Save } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAdminReference, useSaveCategory, useSaveDepartment, type Category, type Department } from "@/data/admin";
import type { LabelLocaleCode, Labels, LocaleCode } from "@/data/database.types";
import { errorMessageKey } from "@/domain/errors";
import { CategoryIcon, categoryIconNames } from "@/features/reports-ui/CategoryIcon";
import { languages } from "@/i18n/languages";
import { useFormat } from "@/i18n/formatting";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Field, Input, Select } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, LoadingState } from "@/shared/ui/States";
import { useToast } from "@/shared/ui/Toast";

/** Required by labels_complete() in the database; the other languages fall back. */
const requiredLabels: readonly LabelLocaleCode[] = ["fr", "ar", "ary", "en"];
const ID_PATTERN = /^[a-z0-9-]{2,40}$/;
const LABEL_MAX = 80;

type Kind = "department" | "category";
type Editing = { kind: Kind; item: Department | Category | null };

function missingLanguages(labels: Partial<Record<LocaleCode, string>>): number {
  return languages.filter((language) => !labels[language.code]?.trim()).length;
}

function ReferenceDialog({ editing, departments, onClose }: { editing: Editing; departments: Department[]; onClose: () => void }) {
  const { t } = useTranslation();
  const format = useFormat();
  const toast = useToast();
  const id = useId();
  const saveDepartment = useSaveDepartment();
  const saveCategory = useSaveCategory();
  const save = editing.kind === "department" ? saveDepartment : saveCategory;
  const item = editing.item;
  const category = editing.kind === "category" ? (item as Category | null) : null;
  const [itemId, setItemId] = useState(item?.id ?? "");
  const [labels, setLabels] = useState<Partial<Record<LocaleCode, string>>>(item?.labels ?? {});
  const [active, setActive] = useState(item?.active ?? true);
  const [icon, setIcon] = useState(category?.icon ?? "circle-help");
  const [defaultDepartment, setDefaultDepartment] = useState(category?.default_department_id ?? "");
  const [submitted, setSubmitted] = useState(false);

  const idError = !ID_PATTERN.test(itemId) ? t("admin.reference.idInvalid") : undefined;
  const iconError = editing.kind === "category" && !categoryIconNames.includes(icon) ? t("admin.reference.iconInvalid") : undefined;
  const labelError = (code: LocaleCode) => {
    const value = labels[code]?.trim() ?? "";
    if (requiredLabels.includes(code as LabelLocaleCode) && !value) return t("admin.reference.labelRequired");
    if (value.length > LABEL_MAX) return t("admin.reference.labelTooLong", { max: LABEL_MAX });
    return undefined;
  };
  const invalid = Boolean(idError || iconError || languages.some((language) => labelError(language.code)));

  async function submit() {
    setSubmitted(true);
    if (invalid) return;
    const cleaned = Object.fromEntries(
      Object.entries(labels)
        .map(([code, value]) => [code, value?.trim() ?? ""])
        .filter(([, value]) => value),
    ) as Labels;
    try {
      if (editing.kind === "department") await saveDepartment.mutateAsync({ id: itemId, labels: cleaned, active });
      else await saveCategory.mutateAsync({ id: itemId, labels: cleaned, active, icon, defaultDepartmentId: defaultDepartment || null });
    } catch {
      return;
    }
    toast(t("admin.reference.saved"));
    onClose();
  }

  const show = (error: string | undefined) => (submitted ? error : undefined);
  const title = t(item ? `admin.reference.edit_${editing.kind}` : `admin.reference.add_${editing.kind}`);

  return (
    <Dialog open onClose={onClose} title={title} closeOnBackdrop={false}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field id={`${id}-id`} label={t("admin.reference.id")} hint={t("admin.reference.idHint")} error={show(idError)}>
          <Input
            id={`${id}-id`}
            value={itemId}
            readOnly={Boolean(item)}
            dir="ltr"
            onChange={(event) => setItemId(event.target.value.toLowerCase())}
            aria-invalid={Boolean(show(idError))}
            aria-describedby={`${id}-id-hint${show(idError) ? ` ${id}-id-error` : ""}`}
          />
        </Field>
        <fieldset className="space-y-3">
          <legend className="font-semibold">{t("admin.reference.labels")}</legend>
          <p className="text-sm text-text-muted">{t("admin.reference.labelsHint")}</p>
          {languages.map((language) => {
            const fieldId = `${id}-label-${language.code}`;
            const error = show(labelError(language.code));
            const required = requiredLabels.includes(language.code as LabelLocaleCode);
            return (
              <Field
                key={language.code}
                id={fieldId}
                label={<span lang={language.htmlLang}>{language.nativeName}</span>}
                optionalLabel={required ? undefined : t("common.optional")}
                error={error}
              >
                <Input
                  id={fieldId}
                  lang={language.htmlLang}
                  dir={language.dir}
                  value={labels[language.code] ?? ""}
                  maxLength={LABEL_MAX + 20}
                  required={required}
                  onChange={(event) => setLabels((current) => ({ ...current, [language.code]: event.target.value }))}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${fieldId}-error` : undefined}
                />
              </Field>
            );
          })}
        </fieldset>
        {editing.kind === "category" && (
          <>
            <Field id={`${id}-icon`} label={t("admin.reference.icon")} hint={t("admin.reference.iconHint")} error={show(iconError)}>
              <div className="flex items-center gap-3">
                <CategoryIcon icon={icon} />
                <Select
                  id={`${id}-icon`}
                  value={icon}
                  dir="ltr"
                  onChange={(event) => setIcon(event.target.value)}
                  aria-invalid={Boolean(show(iconError))}
                  aria-describedby={`${id}-icon-hint${show(iconError) ? ` ${id}-icon-error` : ""}`}
                >
                  {!categoryIconNames.includes(icon) && <option value={icon}>{icon}</option>}
                  {categoryIconNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
              </div>
            </Field>
            <Field id={`${id}-department`} label={t("admin.reference.defaultDepartment")}>
              <Select id={`${id}-department`} value={defaultDepartment} onChange={(event) => setDefaultDepartment(event.target.value)}>
                <option value="">{t("reportDetail.unassigned")}</option>
                {departments
                  .filter((department) => department.active)
                  .map((department) => (
                    <option key={department.id} value={department.id}>
                      {format.label(department.labels)}
                    </option>
                  ))}
              </Select>
            </Field>
          </>
        )}
        <label className="flex min-h-11 cursor-pointer items-start gap-3 font-medium">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
          <span>
            <span className="block">{t("admin.reference.active")}</span>
            <span className="block text-sm font-normal text-text-muted">{t(`admin.reference.activeHint_${editing.kind}`)}</span>
          </span>
        </label>
        {submitted && invalid && <Alert tone="danger">{t("admin.reference.fixErrors")}</Alert>}
        {save.isError && <Alert tone="danger">{t(errorMessageKey(save.error))}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Save aria-hidden className="size-5" />}
            {t("admin.reference.save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ReferenceTable({
  kind,
  items,
  departments,
  onEdit,
}: {
  kind: Kind;
  items: (Department | Category)[];
  departments: Map<string, Department>;
  onEdit: (item: Department | Category) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <div className="overflow-auto rounded-2xl border border-border bg-surface">
      <table className="w-full min-w-[40rem]">
        <caption className="sr-only">{t(`admin.reference.title_${kind}`)}</caption>
        <thead className="bg-surface-muted text-sm text-text-muted">
          <tr>
            <th scope="col" className="border-b border-border px-4 py-3 text-start font-semibold">
              {t("admin.reference.col_name")}
            </th>
            {kind === "category" && (
              <th scope="col" className="border-b border-border px-4 py-3 text-start font-semibold">
                {t("admin.reference.defaultDepartment")}
              </th>
            )}
            <th scope="col" className="border-b border-border px-4 py-3 text-start font-semibold">
              {t("admin.reference.col_languages")}
            </th>
            <th scope="col" className="border-b border-border px-4 py-3 text-start font-semibold">
              {t("admin.reference.col_state")}
            </th>
            <th scope="col" className="border-b border-border px-4 py-3 text-start font-semibold">
              {t("admin.users.col_actions")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => {
            const missing = missingLanguages(item.labels);
            const defaultDepartment = kind === "category" ? (item as Category).default_department_id : null;
            return (
              <tr key={item.id}>
                <th scope="row" className="px-4 py-3 text-start font-normal">
                  <span className="block font-medium">{format.label(item.labels)}</span>
                  <span dir="ltr" className="block font-mono text-xs text-text-muted">
                    {item.id}
                  </span>
                </th>
                {kind === "category" && (
                  <td className="px-4 py-3 text-text-muted">
                    {defaultDepartment ? format.label(departments.get(defaultDepartment)?.labels) : t("reportDetail.unassigned")}
                  </td>
                )}
                <td className="px-4 py-3 text-sm">
                  {missing === 0 ? t("admin.reference.allLanguages") : t("admin.reference.missingLanguages", { count: missing })}
                </td>
                <td className="px-4 py-3 text-sm">{item.active ? t("admin.reference.stateActive") : t("admin.reference.stateInactive")}</td>
                <td className="px-4 py-3">
                  <Button variant="secondary" size="sm" onClick={() => onEdit(item)}>
                    <Pencil aria-hidden className="size-4" />
                    {t("admin.reference.edit")}
                    <span className="sr-only"> {format.label(item.labels)}</span>
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminReferencePage() {
  const { t } = useTranslation();
  const reference = useAdminReference();
  const [editing, setEditing] = useState<Editing | null>(null);

  if (reference.isPending) return <LoadingState />;
  if (reference.isError) return <ErrorState error={reference.error} onRetry={() => void reference.refetch()} />;
  const departments = new Map(reference.data.departments.map((department) => [department.id, department]));

  return (
    <div className="container-page space-y-6 pb-10">
      <PageHeader title={t("admin.reference.title")} description={t("admin.reference.subtitle")} />
      {(["department", "category"] as const).map((kind) => (
        <section key={kind} aria-labelledby={`reference-${kind}`} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id={`reference-${kind}`} className="text-xl font-bold">
              {t(`admin.reference.title_${kind}`)}
            </h2>
            <Button size="sm" onClick={() => setEditing({ kind, item: null })}>
              <Plus aria-hidden className="size-4" />
              {t(`admin.reference.add_${kind}`)}
            </Button>
          </div>
          <ReferenceTable
            kind={kind}
            items={kind === "department" ? reference.data.departments : reference.data.categories}
            departments={departments}
            onEdit={(item) => setEditing({ kind, item })}
          />
        </section>
      ))}
      <p className="text-sm text-text-muted">{t("admin.reference.auditNote")}</p>
      {editing && <ReferenceDialog editing={editing} departments={reference.data.departments} onClose={() => setEditing(null)} />}
    </div>
  );
}
