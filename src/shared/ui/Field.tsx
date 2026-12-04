import { ChevronDown, CircleAlert } from "lucide-react";
import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

const control = cn(
  "block w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-base text-text min-h-12",
  "transition-[border-color,box-shadow] duration-150 hover:border-text-muted",
  "focus-visible:border-primary focus-visible:shadow-[0_0_0_4px_var(--color-accent)]",
  "aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-bg/30",
  "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70",
);

export function describedBy(id: string, parts: { hint?: unknown; error?: unknown }): string | undefined {
  const ids = [parts.hint ? `${id}-hint` : null, parts.error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

interface FieldProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optionalLabel?: string;
  className?: string;
  children: ReactNode;
}

/** Label, hint and error bound to the control through `${id}-hint` / `${id}-error`. */
export function Field({ id, label, hint, error, optionalLabel, className, children }: FieldProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 font-semibold">
        <span>{label}</span>
        {optionalLabel && <span className="text-sm font-normal text-text-muted">{optionalLabel}</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-text-muted">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

/** Error message with an icon, so the error is not conveyed by colour alone. */
export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm font-medium text-danger animate-fade-rise">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(control, className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cn(control, "min-h-32 resize-y leading-relaxed", className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...props }, ref) {
  return (
    <span className="relative block">
      <select ref={ref} className={cn(control, "cursor-pointer appearance-none pe-10", className)} {...props} />
      <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-text-muted" />
    </span>
  );
});
