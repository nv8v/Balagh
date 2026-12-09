/** Named imports only, so the lazy chunk carries just what error tracking uses (no replay, feedback or tracing). */
export { captureException, init } from "@sentry/browser";
