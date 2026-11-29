"use client";

// LinkButton — the link equivalent of Button, so navigation and actions share
// one visual language. Used by the "Back / next step" pills on every screen.

import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

export function LinkButton({ href, className, children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-semibold text-primary-strong no-underline transition-[background-color,border-color,transform] hover:border-primary hover:bg-primary-soft active:scale-[0.98]",
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}