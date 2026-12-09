/**
 * Database types for supabase-js, written to match supabase/migrations.
 * Regenerate with `npx supabase gen types typescript --project-id <ref>` once a
 * project is linked, and keep this file in sync with every migration.
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ReportStatus = "submitted" | "under_review" | "accepted" | "in_progress" | "resolved" | "rejected";
export type AppRole = "citizen" | "agent" | "admin";
export type LocaleCode = "fr" | "ar" | "ary" | "en" | "zgh" | "es" | "de";
/** Languages every reference-data label must provide (see labels_complete in the foundation migration). */
export type LabelLocaleCode = "fr" | "ar" | "ary" | "en";
export type Labels = Record<LabelLocaleCode, string> & Partial<Record<LocaleCode, string>>;

type Timestamps = { created_at: string; updated_at: string };

export interface Database {
  public: {
    Tables: {
      cities: {
        Row: {
          id: string;
          code: string;
          labels: Labels;
          center_lat: number;
          center_lng: number;
          default_zoom: number;
          min_lat: number;
          min_lng: number;
          max_lat: number;
          max_lng: number;
          timezone: string;
          enabled: boolean;
        } & Timestamps;
        Insert: Omit<Database["public"]["Tables"]["cities"]["Row"], "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["cities"]["Insert"]>;
        Relationships: [];
      };
      prefectures: {
        Row: { id: string; city_id: string; labels: Labels; sort_order: number } & Timestamps;
        Insert: { id: string; city_id: string; labels: Labels; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["prefectures"]["Insert"]>;
        Relationships: [];
      };
      arrondissements: {
        Row: { id: string; city_id: string; prefecture_id: string | null; labels: Labels; sort_order: number } & Timestamps;
        Insert: { id: string; city_id: string; prefecture_id?: string | null; labels: Labels; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["arrondissements"]["Insert"]>;
        Relationships: [];
      };
      neighborhoods: {
        Row: { id: string; arrondissement_id: string; labels: Labels; verified: boolean; sort_order: number } & Timestamps;
        Insert: { id: string; arrondissement_id: string; labels: Labels; verified?: boolean; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["neighborhoods"]["Insert"]>;
        Relationships: [];
      };
      departments: {
        Row: { id: string; labels: Labels; active: boolean; sort_order: number } & Timestamps;
        Insert: { id: string; labels: Labels; active?: boolean; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["departments"]["Insert"]>;
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          labels: Labels;
          icon: string;
          default_department_id: string | null;
          active: boolean;
          sort_order: number;
        } & Timestamps;
        Insert: { id: string; labels: Labels; icon: string; default_department_id?: string | null; active?: boolean; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          role: AppRole;
          department_id: string | null;
          display_name: string | null;
          preferred_locale: LocaleCode;
          email_notifications: boolean;
        } & Timestamps;
        Insert: never;
        Update: {
          display_name?: string | null;
          preferred_locale?: LocaleCode;
          email_notifications?: boolean;
          role?: AppRole;
          department_id?: string | null;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          reference: string;
          reporter_id: string | null;
          city_id: string;
          arrondissement_id: string;
          neighborhood_id: string | null;
          category_id: string;
          department_id: string | null;
          description: string;
          address: string | null;
          lat: number;
          lng: number;
          status: ReportStatus;
          rejection_reason: string | null;
          is_public: boolean;
        } & Timestamps;
        Insert: {
          city_id: string;
          arrondissement_id: string;
          neighborhood_id?: string | null;
          category_id: string;
          description: string;
          address?: string | null;
          lat: number;
          lng: number;
        };
        Update: {
          description?: string;
          address?: string | null;
          neighborhood_id?: string | null;
          category_id?: string;
          department_id?: string | null;
          is_public?: boolean;
        };
        Relationships: [
          { foreignKeyName: "reports_category_id_fkey"; columns: ["category_id"]; isOneToOne: false; referencedRelation: "categories"; referencedColumns: ["id"] },
          { foreignKeyName: "reports_department_id_fkey"; columns: ["department_id"]; isOneToOne: false; referencedRelation: "departments"; referencedColumns: ["id"] },
          { foreignKeyName: "reports_neighborhood_id_fkey"; columns: ["neighborhood_id"]; isOneToOne: false; referencedRelation: "neighborhoods"; referencedColumns: ["id"] },
          { foreignKeyName: "reports_reporter_id_fkey"; columns: ["reporter_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      report_images: {
        Row: {
          id: string;
          report_id: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          width: number | null;
          height: number | null;
          position: number;
          created_at: string;
        };
        Insert: {
          report_id: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          width?: number | null;
          height?: number | null;
          position?: number;
        };
        Update: never;
        Relationships: [
          { foreignKeyName: "report_images_report_id_fkey"; columns: ["report_id"]; isOneToOne: false; referencedRelation: "reports"; referencedColumns: ["id"] },
        ];
      };
      report_status_transitions: {
        Row: { from_status: ReportStatus; to_status: ReportStatus };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      status_history: {
        Row: {
          id: number;
          report_id: string;
          from_status: ReportStatus | null;
          to_status: ReportStatus;
          changed_by: string | null;
          note: string | null;
          is_internal: boolean;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          { foreignKeyName: "status_history_report_id_fkey"; columns: ["report_id"]; isOneToOne: false; referencedRelation: "reports"; referencedColumns: ["id"] },
          { foreignKeyName: "status_history_changed_by_fkey"; columns: ["changed_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      transition_report: {
        Args: {
          p_report_id: string;
          p_to: ReportStatus;
          p_note?: string | null;
          p_rejection_reason?: string | null;
          p_internal?: boolean;
        };
        Returns: Database["public"]["Tables"]["reports"]["Row"];
      };
      public_reports: {
        Args: { p_city_id?: string | null; p_category_id?: string | null; p_status?: ReportStatus | null; p_limit?: number };
        Returns: {
          id: string;
          reference: string;
          category_id: string;
          status: ReportStatus;
          arrondissement_id: string;
          lat: number;
          lng: number;
          created_at: string;
          thumbnail_path: string | null;
        }[];
      };
      report_stats: {
        Args: { p_from?: string | null; p_to?: string | null };
        Returns: Json;
      };
      security_policy: {
        Args: Record<never, never>;
        Returns: Json;
      };
      client_telemetry: {
        Args: { p_kind: string; p_detail?: Json };
        Returns: undefined;
      };
      export_my_data: {
        Args: Record<never, never>;
        Returns: Json;
      };
      admin_list_users: {
        Args: { p_search?: string | null; p_role?: AppRole | null; p_limit?: number; p_offset?: number };
        Returns: {
          id: string;
          email: string;
          display_name: string | null;
          role: AppRole;
          department_id: string | null;
          created_at: string;
          last_sign_in_at: string | null;
          mfa_enrolled: boolean;
          total_count: number;
        }[];
      };
      admin_set_role: {
        Args: { p_user: string; p_role: AppRole; p_department?: string | null };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      admin_save_department: {
        Args: { p_id: string; p_labels: Labels; p_active?: boolean; p_sort_order?: number | null };
        Returns: Database["public"]["Tables"]["departments"]["Row"];
      };
      admin_save_category: {
        Args: {
          p_id: string;
          p_labels: Labels;
          p_icon: string;
          p_default_department: string | null;
          p_active?: boolean;
          p_sort_order?: number | null;
        };
        Returns: Database["public"]["Tables"]["categories"]["Row"];
      };
      staff_export_reports: {
        Args: {
          p_status?: ReportStatus | null;
          p_category?: string | null;
          p_department?: string | null;
          p_arrondissement?: string | null;
          p_from?: string | null;
          p_to?: string | null;
          p_limit?: number;
        };
        Returns: {
          reference: string;
          status: ReportStatus;
          category_id: string;
          department_id: string | null;
          arrondissement_id: string;
          neighborhood_id: string | null;
          is_public: boolean;
          photo_count: number;
          created_at: string;
          updated_at: string;
          status_changed_at: string | null;
        }[];
      };
      admin_bulk_assign: {
        Args: { p_report_ids: string[]; p_department: string };
        Returns: number;
      };
    };
    Enums: { report_status: ReportStatus; app_role: AppRole; locale_code: LocaleCode };
    CompositeTypes: Record<never, never>;
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
