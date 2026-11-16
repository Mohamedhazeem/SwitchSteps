"use client";

// Skeleton primitive — shimmering placeholder for bounded loading/buffering
// states. Decorative only (aria-hidden): screens keep an accessible
// role="status" announcement and aria-busy on the loading region, so screen
// readers still hear "Loading…" while the shimmer is visual.

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-shimmer rounded-lg bg-gradient-to-r from-skeleton via-surface-soft to-skeleton bg-[length:200%_100%]",
        className,
      )}
      {...props}
    />
  );
}

/** A full card-shaped skeleton block, used while a section's data is loading. */
export function SkeletonCard({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-card p-5 sm:p-6", className)}>
      <Skeleton className="h-5 w-1/3 rounded-full" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn("h-4 rounded-full", i % 2 === 0 ? "w-full" : "w-4/5")} />
        ))}
      </div>
    </div>
  );
}
