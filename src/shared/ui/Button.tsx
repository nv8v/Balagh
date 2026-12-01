import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";
import { cn } from "@/shared/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-border-strong bg-surface text-text hover:bg-surface-muted",
  ghost: "text-text hover:bg-surface-muted",
  danger: "border border-danger bg-danger-bg text-danger hover:brightness-95 dark:hover:brightness-125",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-5 text-base",
  sm: "min-h-11 px-3 text-sm",
};

export function buttonClasses(options: { variant?: Variant; size?: Size; block?: boolean; className?: string } = {}) {
  const { variant = "primary", size = "md", block = false, className } = options;
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-60",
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
