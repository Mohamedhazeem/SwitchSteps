"use client";

// Button primitive — the only styled-button surface in the app. Preserves the
// Slice-10 contract: min 2.75rem (44px) touch target, visible focus ring via
// the global :focus-visible rule, never colour-only state (disabled carries
// opacity + cursor). ref passes through (React 19 ref-as-prop) so existing
// trigger/dialog focus logic keeps working.

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "danger";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white border border-primary shadow-sm hover:bg-primary-strong hover:shadow-md",
  secondary:
    "bg-transparent text-primary-strong border border-primary/60 hover:bg-primary-soft dark:text-primary-strong",
  danger: "bg-danger text-white border border-danger shadow-sm hover:bg-danger-strong hover:shadow-md",
};

export function Button({ variant = "primary", className, type = "button", ...props }: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 font-semibold whitespace-nowrap",
        "transition-[background-color,border-color,box-shadow,transform] duration-150",
        "active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
