/**
 * Removes personal data from error-tracking events before they leave the browser.
 * Fail-closed: unknown context is dropped, every remaining string is scrubbed, and keys that
 * usually carry personal data are removed wherever they appear.
 */

const replacements: ReadonlyArray<[RegExp, string]> = [
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]"],
  [/\bBearer\s+[\w.~+/=-]+/gi, "Bearer [token]"],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"],
  [/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]"],
  [/(?:\+|\b00)\d[\d\s().-]{7,}\d/g, "[phone]"],
  [/\b0[5-7](?:[\s.-]?\d){8}\b/g, "[phone]"],
  [/\b[A-Z]{1,2}\d{5,6}\b/g, "[id]"],
  [/-?\b\d{1,3}\.\d{4,}\b/g, "[coord]"],
];

const sensitiveKey =
  /^(e-?mail|phone|tel|mobile|display_?name|full_?name|first_?name|last_?name|lat|lng|lon|latitude|longitude|coords?|position|address|description|note|message_body|password|token|access_token|refresh_token|secret|authorization|cookies?|photos?|images?|file|body|data)$/i;

const stripQuery = (url: string) => url.replace(/[?#].*$/s, "");

export function scrubUrl(url: string): string {
  return scrubText(stripQuery(url));
}

export function scrubText(text: string): string {
  let result = text.replace(/https?:\/\/[^\s"'<>]+/g, (url) => url.replace(/[?#][^\s"'<>]*/, ""));
  for (const [pattern, replacement] of replacements) result = result.replace(pattern, replacement);
  return result;
}

/** Deep copy with sensitive keys removed and every string scrubbed. */
export function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[truncated]";
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => scrubValue(item, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (sensitiveKey.test(key)) continue;
      out[key] = scrubValue(item, depth + 1);
    }
    return out;
  }
  return value;
}

interface Frame {
  filename?: string;
  abs_path?: string;
  vars?: unknown;
  pre_context?: unknown;
  context_line?: unknown;
  post_context?: unknown;
  [key: string]: unknown;
}

export interface ScrubbableEvent {
  user?: unknown;
  request?: { url?: string; [key: string]: unknown };
  extra?: unknown;
  contexts?: Record<string, unknown>;
  breadcrumbs?: ScrubbableBreadcrumb[];
  exception?: { values?: Array<{ value?: string; stacktrace?: { frames?: Frame[] } }> };
  [key: string]: unknown;
}

export interface ScrubbableBreadcrumb {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

const keptContexts = new Set(["browser", "os", "device", "runtime", "trace"]);
const droppedBreadcrumbs = new Set(["console", "ui.input", "sentry.event", "sentry.transaction"]);

export function scrubBreadcrumb<T extends object>(input: T): T | null {
  const breadcrumb = input as ScrubbableBreadcrumb;
  if (breadcrumb.category && droppedBreadcrumbs.has(breadcrumb.category)) return null;
  const data = breadcrumb.data ?? {};
  const kept: Record<string, unknown> = {};
  for (const key of ["method", "status_code", "url", "from", "to"]) {
    const value = data[key];
    if (typeof value === "string") kept[key] = scrubUrl(value);
    else if (typeof value === "number") kept[key] = value;
  }
  return {
    ...breadcrumb,
    message: breadcrumb.message ? scrubText(breadcrumb.message) : undefined,
    data: Object.keys(kept).length > 0 ? kept : undefined,
  } as T;
}

export function scrubEvent<T extends object>(input: T): T {
  const event = input as ScrubbableEvent;
  const copy = scrubValue({ ...event, user: undefined, extra: undefined, breadcrumbs: undefined, request: undefined }) as ScrubbableEvent;
  if (event.request?.url) copy.request = { url: scrubUrl(event.request.url) };
  copy.contexts = Object.fromEntries(
    Object.entries(event.contexts ?? {})
      .filter(([key]) => keptContexts.has(key))
      .map(([key, value]) => [key, scrubValue(value)]),
  );
  copy.breadcrumbs = (event.breadcrumbs ?? []).map((crumb) => scrubBreadcrumb(crumb)).filter((crumb) => crumb !== null);
  copy.exception?.values?.forEach((exception, i) => {
    exception.stacktrace?.frames?.forEach((frame, j) => {
      const original = event.exception?.values?.[i]?.stacktrace?.frames?.[j];
      delete frame.vars;
      delete frame.pre_context;
      delete frame.context_line;
      delete frame.post_context;
      // Bundle file names must survive intact so source maps still resolve.
      if (original?.filename) frame.filename = stripQuery(original.filename);
      if (original?.abs_path) frame.abs_path = stripQuery(original.abs_path);
    });
  });
  return copy as T;
}
