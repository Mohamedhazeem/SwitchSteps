"use client";

// Card primitive — the shared surface for every screen section. Renders a
// semantic <section> by default; pass `as="div"` where a section landmark
// would be wrong. Entrance animation is transform/opacity only (no layout
// shift) and is disabled by the prefers-reduced-motion kill switch.

import type { ComponentProps, ElementType } from "react";
import { cn } from "@/ui/lib/cn";

export function Card({ as = "section", className, ...props }: ComponentProps<"section"> & { as?: ElementType }) {
  const Tag = as;
  return (
    <Tag
      className={cn(
        "animate-fade-up rounded-2xl border border-line bg-card p-5 shadow-[0_1px_2px_rgba(20,40,60,0.06),0_8px_24px_-12px_rgba(20,40,60,0.12)] sm:p-6",
        "dark:shadow-[0_1px_2px_rgba(0,0,0,0.4)]",
        className,
      )}
      {...props}
    />
  );
}
