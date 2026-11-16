"use client";

// Toggle — a modern switch visually, but a real, visible, clickable
// <input type="checkbox"> semantically. The input IS the track (via
// appearance-none), so label-driven clicks and keyboard toggles land on the
// control itself — no hidden-input actionability traps. The knob is a
// pointer-events-none sibling that slides via peer-checked.

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

export function Toggle({ className, ...props }: ComponentProps<"input">) {
  return (
    <span className={cn("relative inline-flex shrink-0 items-center", className)}>
      <input
        type="checkbox"
        className={cn(
          "peer h-6 w-11 cursor-pointer appearance-none rounded-full bg-line transition-colors duration-200",
          "checked:bg-primary",
          "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
        )}
        {...props}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1 top-1 size-4 rounded-full bg-white shadow transition-transform duration-200 peer-checked:translate-x-5"
      />
    </span>
  );
}
