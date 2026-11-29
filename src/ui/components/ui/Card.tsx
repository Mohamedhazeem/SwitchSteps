"use client";

// Card primitive — the shared surface for every screen section. Entrance
// animation is transform/opacity only (no layout shift) and is disabled by the
// prefers-reduced-motion kill switch.

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "animate-fade-up rounded-2xl border border-line bg-card p-5 shadow-[0_1px_2px_rgba(20,40,60,0.06),0_8px_24px_-12px_rgba(20,40,60,0.12)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(20,40,60,0.08),0_16px_32px_-16px_rgba(20,40,60,0.18)] sm:p-6",
        "dark:shadow-[0_1px_2px_rgba(0,0,0,0.4)]",
        className,
      )}
      {...props}
    />
  );
}