"use client";

// PageHeader — consistent h1 treatment with a soft entrance animation.
// Callers keep their exact heading text (pinned by e2e selectors).

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

export function PageHeader({ className, children, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "animate-fade-up text-2xl font-extrabold tracking-tight text-fg sm:text-3xl",
        className,
      )}
      {...props}
    >
      {children}
    </h1>
  );
}
