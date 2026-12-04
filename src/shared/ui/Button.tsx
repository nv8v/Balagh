import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";
import { cn } from "@/shared/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm" | "lg";

const variants: Record<Variant, string> = {
  primary: "lift bg-primary text-on-primary shadow-card hover:bg-primary-hover",
  secondary: "lift border border-border-strong bg-surface text-text hover:border-text-muted hover:bg-surface-muted",
  ghost: "text-text transition-colors hover:bg-surface-muted",
  danger: "lift border border-danger bg-danger-bg text-danger hover:brightness-95 dark:hover:brightness-125",
};

const sizes: Record<Size, string> = {
  lg: "min-h-13 px-6 text-base sm:text-lg",
  md: "min-h-11 px-5 text-base",
  sm: "min-h-11 px-3.5 text-sm",
};

export function buttonClasses(options: { variant?: Variant; size?: Size; block?: boolean; className?: string } = {}) {
  const { variant = "primary", size = "md", block = false, className } = options;
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap select-none",
    "disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none",
    variants[variant],
    sizes[size],
    block && "w-full",
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
}

export function Button({ variant, size, block, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses({ variant, size, block, className })} {...props} />;
}

export function ButtonLink({ variant, size, block, className, ...props }: LinkProps & { variant?: Variant; size?: Size; block?: boolean }) {
  return <Link className={buttonClasses({ variant, size, block, className })} {...props} />;
}
