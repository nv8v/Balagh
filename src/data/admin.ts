import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toCsv } from "@/domain/csv";
import type { AppRole, Labels, Tables } from "./database.types";
import { dayRangeUtc } from "@/domain/dates";
import type { AdminReportFilters } from "./reports";
import { db } from "./supabase";

export const ADMIN_USERS_PAGE_SIZE = 25;
/** Rows per CSV export; the database caps it at 10 000. */
export const EXPORT_ROW_LIMIT = 5000;

/* ----------------------------------------------------------------- users and roles */

export function useAdminUsers(search: string, role: AppRole | undefined, page: number) {
  return useQuery({
    queryKey: ["admin-users", search, role, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await db().rpc("admin_list_users", {
        p_search: search || null,
        p_role: role ?? null,
        p_limit: ADMIN_USERS_PAGE_SIZE,
        p_offset: (page - 1) * ADMIN_USERS_PAGE_SIZE,
      });
      if (error) throw error;
      return { items: data ?? [], total: data?.[0]?.total_count ?? 0 };
    },
  });
}

export interface RoleChange {
  userId: string;
  role: AppRole;
  departmentId: string | null;
}

export function useSetRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: RoleChange) => {
      const { data, error } = await db().rpc("admin_set_role", {
        p_user: change.userId,
        p_role: change.role,
        p_department: change.role === "agent" ? change.departmentId : null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

/* ----------------------------------------------------------------- departments and categories */

/** Every department and category, inactive ones included (the citizen form only loads active ones). */
export function useAdminReference() {
  return useQuery({
    queryKey: ["admin-reference"],
    queryFn: async () => {
      const [departments, categories] = await Promise.all([
        db().from("departments").select("*").order("sort_order"),
        db().from("categories").select("*").order("sort_order"),
      ]);
      if (departments.error) throw departments.error;
      if (categories.error) throw categories.error;
      return { departments: departments.data ?? [], categories: categories.data ?? [] };
    },
  });
}

export interface DepartmentInput {
  id: string;
  labels: Labels;
  active: boolean;
}

export interface CategoryInput extends DepartmentInput {
  icon: string;
  defaultDepartmentId: string | null;
}

function useReferenceMutation<T>(save: (input: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-reference"] });
      void queryClient.invalidateQueries({ queryKey: ["reference"] });
    },
  });
}

export function useSaveDepartment() {
  return useReferenceMutation(async (input: DepartmentInput) => {
    const { error } = await db().rpc("admin_save_department", { p_id: input.id, p_labels: input.labels, p_active: input.active });
    if (error) throw error;
  });
}

export function useSaveCategory() {
  return useReferenceMutation(async (input: CategoryInput) => {
    const { error } = await db().rpc("admin_save_category", {
      p_id: input.id,
      p_labels: input.labels,
      p_icon: input.icon,
      p_default_department: input.defaultDepartmentId,
      p_active: input.active,
    });
    if (error) throw error;
  });
}

export type Department = Tables<"departments">;
export type Category = Tables<"categories">;

/* ----------------------------------------------------------------- reports */

export const exportColumns = [
  "reference",
  "status",
  "category_id",
  "department_id",
  "arrondissement_id",
  "neighborhood_id",
  "is_public",
  "photo_count",
  "created_at",
  "updated_at",
  "status_changed_at",
] as const;

function download(content: string, filename: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads the filtered reports as CSV. The database leaves out every piece of personal data and audits the export. */
export function useExportReports() {
  return useMutation({
    mutationFn: async (filters: AdminReportFilters) => {
      const created = dayRangeUtc(filters);
      const { data, error } = await db().rpc("staff_export_reports", {
        p_status: filters.status ?? null,
        p_category: filters.categoryId ?? null,
        p_department: filters.departmentId ?? null,
        p_arrondissement: filters.arrondissementId ?? null,
        p_from: created.gte ?? null,
        p_to: created.lt ?? null,
        p_limit: EXPORT_ROW_LIMIT,
      });
      if (error) throw error;
      const rows = data ?? [];
      download(
        toCsv(exportColumns, rows.map((row) => exportColumns.map((column) => row[column]))),
        `balagh-reports-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      return { rows: rows.length, truncated: rows.length >= EXPORT_ROW_LIMIT };
    },
  });
}

export function useBulkAssign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ reportIds, departmentId }: { reportIds: string[]; departmentId: string }) => {
      const { data, error } = await db().rpc("admin_bulk_assign", { p_report_ids: reportIds, p_department: departmentId });
      if (error) throw error;
      return data ?? 0;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["report-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["report"] });
    },
  });
}
