import { scrubBreadcrumb, scrubEvent } from "./scrub";

type Sentry = typeof import("./sentryClient");

let client: Promise<Sentry | null> | null = null;

export interface ErrorTrackingEnv {
  PROD: boolean;
  VITE_SENTRY_DSN?: string;
  VITE_SENTRY_ENVIRONMENT?: string;
  VITE_APP_RELEASE?: string;
}

/**
 * Off unless a DSN is configured for a production build. The SDK is loaded lazily so it never
 * weighs on the first page load, and every event passes through the PII scrubber.
 */
export function initErrorTracking(env: ErrorTrackingEnv = import.meta.env, load: () => Promise<Sentry> = () => import("./sentryClient")) {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!env.PROD || !dsn || client) return client;
  client = load()
    .then((Sentry) => {
      Sentry.init({
        dsn,
        environment: env.VITE_SENTRY_ENVIRONMENT || "production",
        release: env.VITE_APP_RELEASE || undefined,
        sendDefaultPii: false,
        tracesSampleRate: 0,
        maxBreadcrumbs: 30,
        allowUrls: [window.location.origin],
        beforeSend: (event) => scrubEvent(event),
        beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
      });
      return Sentry;
    })
    .catch(() => null);
  return client;
}

/** Sends an unexpected error (never expected ones like validation or offline). */
export function reportError(error: unknown) {
  void client?.then((Sentry) => Sentry?.captureException(error));
}

export function resetErrorTrackingForTests() {
  client = null;
}
