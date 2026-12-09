import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/data/supabase";
import { HONEYPOT_FIELD, type TrapSignal } from "@/domain/form-traps";

/** Bait for bots only; never shown to people, so it is not translated. */
const HONEYPOT_LABEL = "Website";

/**
 * Invisible to people and assistive technology, but present in the DOM for form-filling bots.
 * Off-screen rather than display:none, which many bots skip.
 */
export function HoneypotField() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -start-[10000px] top-auto size-px overflow-hidden">
      <label htmlFor={HONEYPOT_FIELD}>{HONEYPOT_LABEL}</label>
      <input id={HONEYPOT_FIELD} name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
    </div>
  );
}

export function readHoneypot(form: HTMLFormElement | null | undefined): string {
  const field = form?.elements.namedItem(HONEYPOT_FIELD);
  return field instanceof HTMLInputElement ? field.value : "";
}

/** Milliseconds since the component mounted (restarted whenever `resetKey` changes). */
export function useElapsed(resetKey?: unknown): () => number {
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, [resetKey]);
  return useCallback(() => (startedAt.current ? Date.now() - startedAt.current : 0), []);
}

/** Fire-and-forget: never awaited, never surfaces an error, never changes what the user sees. */
export function reportFormTrap(signal: TrapSignal, form: string, elapsedMs: number) {
  if (!supabase) return;
  void supabase
    .rpc("client_telemetry", { p_kind: signal, p_detail: { form, elapsed_ms: Math.round(elapsedMs) } })
    .then(
      () => undefined,
      () => undefined,
    );
}
