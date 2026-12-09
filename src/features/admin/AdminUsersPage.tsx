import { ChevronLeft, ChevronRight, LoaderCircle, Search, ShieldCheck, UserCog } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { ADMIN_USERS_PAGE_SIZE, useAdminUsers, useSetRole } from "@/data/admin";
import type { AppRole } from "@/data/database.types";
import { byId, useReferenceData } from "@/data/reference";
import { errorMessageKey } from "@/domain/errors";
import { useAuth } from "@/features/auth/AuthProvider";
import { useFormat } from "@/i18n/formatting";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Field, Input, Select } from "@/shared/ui/Field";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/shared/ui/States";
import { useToast } from "@/shared/ui/Toast";

const roles: readonly AppRole[] = ["citizen", "agent", "admin"];
const isRole = (value: string | null): value is AppRole => roles.includes(value as AppRole);

interface Account {
  id: string;
  email: string;
  role: AppRole;
  department_id: string | null;
}

function RoleDialog({ account, onClose }: { account: Account; onClose: () => void }) {
  const { t } = useTranslation();
  const format = useFormat();
  const toast = useToast();
  const id = useId();
  const reference = useReferenceData();
  const setRole = useSetRole();
  const [role, setRoleValue] = useState<AppRole>(account.role);
  const [departmentId, setDepartmentId] = useState(account.department_id ?? "");
  const needsDepartment = role === "agent" && !departmentId;

  async function save() {
    try {
      await setRole.mutateAsync({ userId: account.id, role, departmentId: departmentId || null });
    } catch {
      return;
    }
    toast(t("admin.users.saved"));
    onClose();
  }

  return (
    <Dialog open onClose={onClose} title={t("admin.users.dialogTitle")}>
      <p className="text-text-muted">
        <span dir="ltr" className="font-mono font-semibold text-text">
          {account.email}
        </span>
      </p>
      <fieldset className="space-y-2">
        <legend className="font-semibold">{t("admin.users.role")}</legend>
        {roles.map((option) => (
          <label key={option} className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="radio"
              name={`${id}-role`}
              value={option}
              checked={role === option}
              onChange={() => setRoleValue(option)}
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <span>
              <span className="block font-medium">{t(`admin.users.role_${option}`)}</span>
              <span className="block text-sm text-text-muted">{t(`admin.users.roleHint_${option}`)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {role === "agent" && (
        <Field id={`${id}-department`} label={t("filters.department")} error={needsDepartment ? t("admin.users.departmentRequired") : undefined}>
          <Select
            id={`${id}-department`}
            value={departmentId}
            onChange={(event) => setDepartmentId(event.target.value)}
            aria-invalid={needsDepartment}
            aria-describedby={needsDepartment ? `${id}-department-error` : undefined}
          >
            <option value="">{t("admin.users.chooseDepartment")}</option>
            {reference.data?.departments.map((department) => (
              <option key={department.id} value={department.id}>
                {format.label(department.labels)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Alert tone="info">{t("admin.users.auditNote")}</Alert>
      {setRole.isError && <Alert tone="danger">{t(errorMessageKey(setRole.error))}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button disabled={needsDepartment || setRole.isPending} aria-busy={setRole.isPending} onClick={() => void save()}>
          {setRole.isPending ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <UserCog aria-hidden className="size-5" />}
          {t("admin.users.save")}
        </Button>
      </div>
    </Dialog>
  );
}

export default function AdminUsersPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const search = params.get("q")?.trim() ?? "";
  const roleParam = params.get("role");
  const role = isRole(roleParam) ? roleParam : undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const users = useAdminUsers(search, role, page);
  const reference = useReferenceData();
  const departments = byId(reference.data?.departments ?? []);
  const [editing, setEditing] = useState<Account | null>(null);
  const totalPages = Math.max(1, Math.ceil((users.data?.total ?? 0) / ADMIN_USERS_PAGE_SIZE));

  function goTo(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set("page", String(nextPage));
    setParams(next);
  }

  return (
    <div className="container-page space-y-5 pb-10">
      <PageHeader title={t("admin.users.title")} description={t("admin.users.subtitle")} />

      <form
        key={params.toString()}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const next = new URLSearchParams();
          const q = String(data.get("q") ?? "").trim();
          const r = String(data.get("role") ?? "");
          if (q) next.set("q", q);
          if (r) next.set("role", r);
          setParams(next);
        }}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-5 shadow-card"
      >
        <label className="min-w-60 flex-1 space-y-1">
          <span className="text-sm font-medium">{t("admin.users.search")}</span>
          <Input name="q" type="search" defaultValue={search} dir="ltr" autoComplete="off" />
        </label>
        <label className="space-y-1">
          <span className="text-sm font-medium">{t("admin.users.role")}</span>
          <Select name="role" defaultValue={role ?? ""}>
            <option value="">{t("filters.all")}</option>
            {roles.map((option) => (
              <option key={option} value={option}>
                {t(`admin.users.role_${option}`)}
              </option>
            ))}
          </Select>
        </label>
        <Button type="submit" size="sm">
          <Search aria-hidden className="size-4" />
          {t("filters.apply")}
        </Button>
      </form>

      <p aria-live="polite" className="font-medium">
        {users.isSuccess ? t("admin.users.count", { count: users.data.total }) : null}
      </p>

      {users.isPending && <LoadingState />}
      {users.isError && <ErrorState error={users.error} onRetry={() => void users.refetch()} />}
      {users.isSuccess && users.data.items.length === 0 && <EmptyState title={t("admin.users.emptyTitle")} body={t("admin.users.emptyBody")} />}

      {users.isSuccess && users.data.items.length > 0 && (
        <div className="overflow-auto rounded-2xl border border-border bg-surface shadow-card">
          <table className="w-full min-w-[52rem]">
            <caption className="sr-only">{t("admin.users.title")}</caption>
            <thead className="bg-surface-muted text-sm text-text-muted">
              <tr>
                {(["email", "role", "department", "mfa", "lastSignIn", "actions"] as const).map((column) => (
                  <th key={column} scope="col" className="border-b border-border px-4 py-3.5 text-start font-semibold whitespace-nowrap">
                    {t(`admin.users.col_${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.data.items.map((account) => (
                <tr key={account.id}>
                  <th scope="row" className="px-4 py-3.5 text-start font-normal">
                    <span dir="ltr" className="block font-mono text-sm font-semibold">
                      {account.email}
                    </span>
                    {account.display_name && <span className="block text-sm text-text-muted">{account.display_name}</span>}
                    {account.id === profile?.id && <span className="text-sm font-medium text-primary">{t("admin.users.you")}</span>}
                  </th>
                  <td className="px-4 py-3.5">{t(`admin.users.role_${account.role}`)}</td>
                  <td className="px-4 py-3.5 text-text-muted">
                    {account.department_id ? format.label(departments.get(account.department_id)?.labels) : t("admin.users.noDepartment")}
                  </td>
                  <td className="px-4 py-3.5">
                    {account.mfa_enrolled ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                        <ShieldCheck aria-hidden className="size-4 text-primary" />
                        {t("admin.users.mfaOn")}
                      </span>
                    ) : (
                      <span className="text-sm text-text-muted">{t("admin.users.mfaOff")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-sm whitespace-nowrap text-text-muted">
                    {account.last_sign_in_at ? format.date(account.last_sign_in_at) : t("admin.users.never")}
                  </td>
                  <td className="px-4 py-3.5">
                    <Button variant="secondary" size="sm" onClick={() => setEditing(account)}>
                      <UserCog aria-hidden className="size-4" />
                      {t("admin.users.change")}
                      <span className="sr-only">
                        {" "}
                        <bdi>{account.email}</bdi>
                      </span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {users.isSuccess && users.data.total > ADMIN_USERS_PAGE_SIZE && (
        <nav aria-label={t("pagination.label")} className="flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => goTo(page - 1)}>
            <ChevronLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t("pagination.previous")}
          </Button>
          <p className="text-sm text-text-muted">{t("pagination.status", { page: format.number(page), total: format.number(totalPages) })}</p>
          <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => goTo(page + 1)}>
            {t("pagination.next")}
            <ChevronRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </Button>
        </nav>
      )}

      {editing && <RoleDialog account={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
