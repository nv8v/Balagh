// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCsp, sentryOrigin } from "../../scripts/security-headers";
import { initErrorTracking, resetErrorTrackingForTests } from "@/observability/errorTracking";
import { scrubBreadcrumb, scrubEvent, scrubText } from "@/observability/scrub";

const personal = [
  "fatima.zahra@example.ma",
  "+212 6 12 34 56 78",
  "0612345678",
  "33.57311",
  "-7.58984",
  "BE123456",
  "8d0f1c3e-5b6a-4c2d-9e8f-7a6b5c4d3e2f",
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
  "Rue des Oudayas 12",
  "Fatima Zahra",
  "secret-reset-code",
];

const event = {
  event_id: "abc",
  message: "Report by fatima.zahra@example.ma at 33.57311,-7.58984 failed",
  user: { id: "8d0f1c3e-5b6a-4c2d-9e8f-7a6b5c4d3e2f", email: "fatima.zahra@example.ma", ip_address: "{{auto}}" },
  request: {
    url: "https://balagh.ma/auth/callback?code=secret-reset-code#access_token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
    headers: { Cookie: "sb=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl", "User-Agent": "Firefox" },
  },
  extra: { address: "Rue des Oudayas 12", phone: "+212 6 12 34 56 78" },
  tags: { locale: "ar", reporter: "Call 0612345678" },
  contexts: { browser: { name: "Firefox", version: "140" }, profile: { display_name: "Fatima Zahra" } },
  exception: {
    values: [
      {
        type: "PostgrestError",
        value: 'insert failed: {"lat":33.57311,"lng":-7.58984,"cin":"BE123456"} for 8d0f1c3e-5b6a-4c2d-9e8f-7a6b5c4d3e2f',
        stacktrace: {
          frames: [
            {
              filename: "https://balagh.ma/assets/index-Bfz0rLG6.js?v=1",
              function: "submit",
              lineno: 1,
              colno: 2000,
              vars: { description: "Trou devant chez Fatima Zahra, Rue des Oudayas 12" },
              context_line: "const email = 'fatima.zahra@example.ma'",
            },
          ],
        },
      },
    ],
  },
  breadcrumbs: [
    { category: "console", message: "profile fatima.zahra@example.ma" },
    { category: "fetch", data: { method: "POST", url: "https://x.supabase.co/rest/v1/reports?select=*&email=fatima.zahra@example.ma", status_code: 400, body: "Fatima Zahra" } },
    { category: "navigation", data: { from: "/my-reports/8d0f1c3e-5b6a-4c2d-9e8f-7a6b5c4d3e2f", to: "/settings?lang=ar" } },
    { category: "ui.input", message: "input[name=phone]" },
  ],
};

describe("error-tracking scrubber", () => {
  it("removes every planted piece of personal data from a realistic event", () => {
    const serialized = JSON.stringify(scrubEvent(event));
    for (const value of personal) expect(serialized).not.toContain(value);
  });

  it("keeps what is needed to debug: type, function, bundle file, browser and safe breadcrumbs", () => {
    const scrubbed = scrubEvent(event);
    const frame = scrubbed.exception!.values![0]!.stacktrace!.frames![0]!;
    expect(scrubbed.exception!.values![0]!.type).toBe("PostgrestError");
    expect(frame.function).toBe("submit");
    expect(frame.filename).toBe("https://balagh.ma/assets/index-Bfz0rLG6.js");
    expect(frame.vars).toBeUndefined();
    expect(frame.context_line).toBeUndefined();
    expect(scrubbed.contexts).toEqual({ browser: { name: "Firefox", version: "140" } });
    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.request).toEqual({ url: "https://balagh.ma/auth/callback" });
    expect(scrubbed.tags).toEqual({ locale: "ar", reporter: "Call [phone]" });
    expect(scrubbed.breadcrumbs!.map((crumb) => crumb.category)).toEqual(["fetch", "navigation"]);
    expect(scrubbed.breadcrumbs![0]!.data).toEqual({ method: "POST", url: "https://x.supabase.co/rest/v1/reports", status_code: 400 });
    expect(scrubbed.breadcrumbs![1]!.data).toEqual({ from: "/my-reports/[id]", to: "/settings" });
  });

  it("scrubs free text without touching ordinary numbers", () => {
    expect(scrubText("Status 404 after 1.5 s, version 10.78.0")).toBe("Status 404 after 1.5 s, version 10.78.0");
    expect(scrubText("call 06 12 34 56 78")).toBe("call [phone]");
    expect(scrubBreadcrumb({ category: "console", message: "x" })).toBeNull();
  });
});

describe("error-tracking start-up", () => {
  afterEach(resetErrorTrackingForTests);

  it("does nothing without a DSN or outside a production build", async () => {
    const load = vi.fn();
    expect(initErrorTracking({ PROD: true, VITE_SENTRY_DSN: "" }, load)).toBeNull();
    expect(initErrorTracking({ PROD: false, VITE_SENTRY_DSN: "https://k@o1.ingest.de.sentry.io/1" }, load)).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it("initialises Sentry without default PII and with the scrubber", async () => {
    const init = vi.fn();
    const sdk = { init, captureException: vi.fn() } as unknown as typeof import("@/observability/sentryClient");
    await initErrorTracking({ PROD: true, VITE_SENTRY_DSN: "https://k@o1.ingest.de.sentry.io/1", VITE_SENTRY_ENVIRONMENT: "staging" }, async () => sdk);
    const options = init.mock.calls[0]![0];
    expect(options).toMatchObject({ dsn: "https://k@o1.ingest.de.sentry.io/1", environment: "staging", sendDefaultPii: false, tracesSampleRate: 0 });
    expect(JSON.stringify(options.beforeSend(event))).not.toContain("fatima.zahra@example.ma");
  });

  it("lets the CSP reach only the configured Sentry ingest origin", () => {
    expect(sentryOrigin("https://key@o42.ingest.de.sentry.io/7")).toEqual(["https://o42.ingest.de.sentry.io"]);
    expect(sentryOrigin("http://key@evil.example/1")).toEqual([]);
    expect(sentryOrigin("not a dsn")).toEqual([]);
    const csp = buildCsp({ scriptHashes: [], sentryDsn: "https://key@o42.ingest.de.sentry.io/7", meta: true });
    expect(csp).toContain("https://challenges.cloudflare.com https://o42.ingest.de.sentry.io;");
    expect(buildCsp({ scriptHashes: [], meta: true })).not.toContain("sentry");
  });
});
