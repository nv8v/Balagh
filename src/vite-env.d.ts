/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Cloudflare Turnstile site key (public). Requires captcha protection enabled in Supabase Auth. */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  /** "true" sends report photos through the report-photo-upload Edge Function (metadata stripped server-side). */
  readonly VITE_SECURE_PHOTO_UPLOAD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
