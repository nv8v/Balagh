/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Cloudflare Turnstile site key (public). Requires captcha protection enabled in Supabase Auth. */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  /** "true" sends report photos through the report-photo-upload Edge Function (metadata stripped server-side). */
  readonly VITE_SECURE_PHOTO_UPLOAD?: string;
  /** Sentry DSN (public). Empty disables error tracking; events are scrubbed of personal data. */
  readonly VITE_SENTRY_DSN?: string;
  /** "production", "staging" or "preview". */
  readonly VITE_SENTRY_ENVIRONMENT?: string;
  /** Release identifier, usually the commit SHA. */
  readonly VITE_APP_RELEASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
