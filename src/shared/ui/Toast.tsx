import { CircleAlert, CircleCheck, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/cn";

type ToastTone = "success" | "danger";
interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
  leaving?: boolean;
}

const VISIBLE = 3;
const DURATION_MS = 6000;
/** Matches animate-toast-out in app.css. */
const EXIT_MS = 150;
/** Peek of each older toast when stacked, and the gap between toasts when spread out. */
const GAP_PX = 14;

const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(null);

function ToastCard({ toast, paused, onDismiss }: { toast: ToastItem; paused: boolean; onDismiss: (id: number) => void }) {
  const { t } = useTranslation();
  const remaining = useRef(DURATION_MS);
  const Icon = toast.tone === "success" ? CircleCheck : CircleAlert;

  // The timer stops while the stack is hovered or focused, and resumes with the time that was left.
  useEffect(() => {
    if (paused || toast.leaving) return;
    const started = Date.now();
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, toast.leaving, toast.id, onDismiss]);

  return (
    <div
      role={toast.tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border bg-surface py-2 ps-3 pe-2 text-text shadow-pop",
        toast.leaving ? "animate-toast-out" : "animate-slide-up",
        toast.tone === "success" ? "border-success/40" : "border-danger/40",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full transition-opacity duration-200 animate-pop-in",
          toast.tone === "success" ? "bg-success-bg text-success" : "bg-danger-bg text-danger",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="flex-1 font-medium transition-opacity duration-200">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-text-muted transition-[opacity,background-color,color] duration-200 hover:bg-surface-muted hover:text-text"
      >
        <X aria-hidden className="size-4" />
        <span className="sr-only">{t("common.close")}</span>
      </button>
    </div>
  );
}

/**
 * At most three toasts. Older ones stack behind the newest (14 px up and 5% smaller per step, text hidden);
 * hovering, focusing or tapping the stack spreads them out and pauses their timers.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const nodes = useRef(new Map<number, HTMLLIElement>());

  const dismiss = useCallback((id: number) => {
    setToasts((items) => items.map((item) => (item.id === id ? { ...item, leaving: true } : item)));
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), EXIT_MS);
  }, []);
  const show = useCallback((message: string, tone: ToastTone = "success") => {
    const id = Date.now() + Math.random();
    setToasts((items) => [...items.filter((item) => !item.leaving).slice(-(VISIBLE - 1)), { id, tone, message }]);
  }, []);
  const value = useMemo(() => show, [show]);

  const live = toasts.filter((item) => !item.leaving);
  if (live.length === 0 && (pinned || hovered || focused)) {
    setPinned(false);
    setHovered(false);
    setFocused(false);
  }
  const expanded = hovered || focused || pinned;

  useLayoutEffect(() => {
    let offset = 0;
    let step = 0;
    // Newest first; a leaving toast keeps its place while the others close the gap.
    for (const toast of [...toasts].reverse()) {
      const node = nodes.current.get(toast.id);
      if (!node || toast.leaving) continue;
      const behind = !expanded && step > 0;
      node.style.transform = expanded ? `translateY(${-offset}px)` : `translateY(${-GAP_PX * step}px) scale(${1 - 0.05 * step})`;
      node.style.zIndex = String(VISIBLE + 1 - step);
      node.dataset.behind = String(behind);
      offset += node.offsetHeight;
      step += 1;
    }
  }, [toasts, expanded]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-16 z-50 flex justify-center px-4 md:bottom-2">
        <ol
          className="grid w-full max-w-md"
          onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
          onPointerLeave={(event) => event.pointerType === "mouse" && setHovered(false)}
          onClick={() => live.length > 1 && setPinned(true)}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
          }}
        >
          {toasts.map((toast) => (
            <li
              key={toast.id}
              ref={(node) => {
                if (node) nodes.current.set(toast.id, node);
                else nodes.current.delete(toast.id);
              }}
              className="toast-slot pointer-events-auto col-start-1 row-start-1 self-end pb-3.5"
            >
              <ToastCard toast={toast} paused={expanded} onDismiss={dismiss} />
            </li>
          ))}
        </ol>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
