import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { dayRangeUtc } from "@/domain/dates";
import type { ProcessedPhoto } from "@/domain/images";
import { referenceSearchTerm } from "@/domain/search";
import type { ReportStatus } from "./database.types";
import { REPORT_IMAGES_BUCKET, db } from "./supabase";

export const ADMIN_PAGE_SIZE = 20;

/* ----------------------------------------------------------------- public map */

export interface PublicReportFilters {
  cityId?: string;
  categoryId?: string;
  status?: ReportStatus;
}

export function usePublicReports(filters: PublicReportFilters) {
  return useQuery({
    queryKey: ["public-reports", filters],
    queryFn: async () => {
      const { data, error } = await db().rpc("public_reports", {
        p_city_id: filters.cityId ?? null,
        p_category_id: filters.categoryId ?? null,
        p_status: filters.status ?? null,
        p_limit: 2000,
      });
      if (error) throw error;
      return data ?? [];
    },
    placeholderData: keepPreviousData,
  });
}

/* ----------------------------------------------------------------- citizen */

export function useMyReports(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-reports", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await db()
        .from("reports")
        .select("id, reference, category_id, arrondissement_id, status, created_at, report_images(storage_path, position)")
        .eq("reporter_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

const detailSelect =
  "*, report_images(id, storage_path, position, width, height), status_history(id, from_status, to_status, note, is_internal, created_at, changed_by, author:profiles!status_history_changed_by_fkey(display_name, role))" as const;

export function useReportDetail(id: string | undefined) {
  return useQuery({
    queryKey: ["report", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await db().from("reports").select(detailSelect).eq("id", id!).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...data,
        report_images: [...data.report_images].sort((a, b) => a.position - b.position),
        status_history: [...data.status_history].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      };
    },
  });
}

export type ReportDetail = NonNullable<ReturnType<typeof useReportDetail>["data"]>;

export interface NewReport {
  cityId: string;
  arrondissementId: string;
  neighborhoodId?: string;
  categoryId: string;
  description: string;
  address?: string;
  lat: number;
  lng: number;
  photos: ReportPhoto[];
}

/** `capturedAt` is the device clock at capture time: informative only, never proof of when or where a photo was taken. */
export type ReportPhoto = ProcessedPhoto & { capturedAt?: string; source?: "camera" | "upload" };

export interface CreatedReport {
  id: string;
  reference: string;
  failedPhotos: number;
}

export async function createReport(input: NewReport): Promise<CreatedReport> {
  const client = db();
  const { data, error } = await client
    .from("reports")
    .insert({
      city_id: input.cityId,
      arrondissement_id: input.arrondissementId,
      neighborhood_id: input.neighborhoodId || null,
      category_id: input.categoryId,
      description: input.description.trim(),
      address: input.address?.trim() || null,
      lat: input.lat,
      lng: input.lng,
    })
    .select("id, reference")
    .single();
  if (error) throw error;

  let failedPhotos = 0;
  for (const [position, photo] of input.photos.entries()) {
    if (secureUploads) {
      if (!(await uploadThroughEdgeFunction(client, data.id, position, photo))) failedPhotos += 1;
      continue;
    }
    const path = `reports/${data.id}/${crypto.randomUUID()}.${photo.extension}`;
    const upload = await client.storage.from(REPORT_IMAGES_BUCKET).upload(path, photo.blob, {
      contentType: photo.mime,
      upsert: false,
      metadata: { source: photo.source === "upload" ? "device_upload" : "in_app_camera", ...(photo.capturedAt ? { captured_at: photo.capturedAt } : {}) },
    });
    if (upload.error) {
      failedPhotos += 1;
      continue;
    }
    const row = await client.from("report_images").insert({
      report_id: data.id,
      storage_path: path,
      mime_type: photo.mime,
      size_bytes: photo.blob.size,
      width: photo.width,
      height: photo.height,
      position,
    });
    if (row.error) {
      failedPhotos += 1;
      await removeOrphanedUpload(client, path);
    }
  }

  return { id: data.id, reference: data.reference, failedPhotos };
}

const secureUploads = import.meta.env.VITE_SECURE_PHOTO_UPLOAD === "true";

/**
 * The report-photo-upload Edge Function checks the file signature, strips EXIF/XMP/IPTC
 * (including GPS) on the server, stores the file and attaches it to the report.
 */
async function uploadThroughEdgeFunction(client: ReturnType<typeof db>, reportId: string, position: number, photo: ReportPhoto) {
  const body = new FormData();
  body.set("report_id", reportId);
  body.set("position", String(position));
  body.set("file", photo.blob, `photo.${photo.extension}`);
  if (photo.capturedAt) body.set("captured_at", photo.capturedAt);
  try {
    const { error } = await client.functions.invoke("report-photo-upload", { body });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Deletes an uploaded file whose report_images row could not be created, so no unreferenced
 * object stays in the bucket. Allowed by the "report-images: owner delete orphan" policy.
 * Best effort: the report itself is already saved and the failure is reported to the user.
 */
async function removeOrphanedUpload(client: ReturnType<typeof db>, path: string) {
  try {
    const { error } = await client.storage.from(REPORT_IMAGES_BUCKET).remove([path]);
    if (error) console.warn("Balagh: could not remove orphaned upload", path, error);
  } catch (error) {
    console.warn("Balagh: could not remove orphaned upload", path, error);
  }
}

export function useCreateReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createReport,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["public-reports"] });
    },
  });
}

/* ----------------------------------------------------------------- staff */

export interface AdminReportFilters {
  status?: ReportStatus;
  categoryId?: string;
  departmentId?: string;
  arrondissementId?: string;
  from?: string;
  to?: string;
  search?: string;
}

export function useAdminReports(filters: AdminReportFilters, page: number) {
  return useQuery({
    queryKey: ["admin-reports", filters, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let query = db()
        .from("reports")
        .select("id, reference, category_id, department_id, arrondissement_id, status, created_at, description", { count: "exact" });
      if (filters.status) query = query.eq("status", filters.status);
      if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
      if (filters.departmentId) query = query.eq("department_id", filters.departmentId);
      if (filters.arrondissementId) query = query.eq("arrondissement_id", filters.arrondissementId);
      const created = dayRangeUtc(filters);
      if (created.gte) query = query.gte("created_at", created.gte);
      if (created.lt) query = query.lt("created_at", created.lt);
      const search = referenceSearchTerm(filters.search);
      if (search) query = query.ilike("reference", `%${search}%`);
      const fromRow = (page - 1) * ADMIN_PAGE_SIZE;
      const { data, error, count } = await query
        .order("created_at", { ascending: false })
        .range(fromRow, fromRow + ADMIN_PAGE_SIZE - 1);
      if (error) throw error;
      return { items: data ?? [], total: count ?? 0 };
    },
  });
}

export function useStaffMapReports() {
  return useQuery({
    queryKey: ["staff-map-reports"],
    queryFn: async () => {
      const { data, error } = await db()
        .from("reports")
        .select("id, reference, category_id, status, lat, lng, created_at")
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export interface TransitionInput {
  reportId: string;
  to: ReportStatus;
  note?: string;
  rejectionReason?: string;
  internal?: boolean;
}

export function useTransitionReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TransitionInput) => {
      const { data, error } = await db().rpc("transition_report", {
        p_report_id: input.reportId,
        p_to: input.to,
        p_note: input.note?.trim() || null,
        p_rejection_reason: input.rejectionReason?.trim() || null,
        p_internal: input.internal ?? false,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, input) => invalidateReport(queryClient, input.reportId),
  });
}

export interface AssignmentInput {
  reportId: string;
  categoryId: string;
  departmentId: string | null;
  isPublic: boolean;
}

export function useUpdateAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AssignmentInput) => {
      const { error } = await db()
        .from("reports")
        .update({ category_id: input.categoryId, department_id: input.departmentId, is_public: input.isPublic })
        .eq("id", input.reportId);
      if (error) throw error;
    },
    onSuccess: (_data, input) => invalidateReport(queryClient, input.reportId),
  });
}

function invalidateReport(queryClient: ReturnType<typeof useQueryClient>, reportId: string) {
  void queryClient.invalidateQueries({ queryKey: ["report", reportId] });
  void queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
  void queryClient.invalidateQueries({ queryKey: ["report-stats"] });
  void queryClient.invalidateQueries({ queryKey: ["staff-map-reports"] });
  void queryClient.invalidateQueries({ queryKey: ["public-reports"] });
}

const countMap = z.record(z.string(), z.number());
const statsSchema = z.object({
  total: z.number(),
  by_status: countMap,
  by_category: countMap,
  by_department: countMap,
  by_arrondissement: countMap,
  by_day: z.array(z.object({ day: z.string(), count: z.number() })),
});
export type ReportStats = z.infer<typeof statsSchema>;

export function useReportStats(range: { from?: string; to?: string }) {
  return useQuery({
    queryKey: ["report-stats", range],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      // report_stats() treats p_to as exclusive.
      const created = dayRangeUtc(range);
      const { data, error } = await db().rpc("report_stats", {
        p_from: created.gte ?? null,
        p_to: created.lt ?? null,
      });
      if (error) throw error;
      return statsSchema.parse(data);
    },
  });
}

/* ----------------------------------------------------------------- media */

/** Short-lived signed URLs; the storage policy decides which photos the caller may see. */
export async function signedUrlMap(paths: readonly string[]) {
  const { data, error } = await db().storage.from(REPORT_IMAGES_BUCKET).createSignedUrls([...paths], 60 * 60);
  if (error) throw error;
  const entries = (data ?? []).flatMap((item) => (item.signedUrl && item.path ? [[item.path, item.signedUrl] as const] : []));
  return new Map<string, string>(entries);
}

export function useSignedUrls(paths: readonly string[]) {
  return useQuery({
    queryKey: ["signed-urls", paths],
    enabled: paths.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: () => signedUrlMap(paths),
  });
}
