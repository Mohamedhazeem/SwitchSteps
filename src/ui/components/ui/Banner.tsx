"use client";

// Banner primitive — warning / alert surfaces. Screens keep their own
// role="alert" / role="status" semantics; this only supplies the visual.

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

const TONES = {
  warn: "border-[2px] border-fg/70 bg-warn-bg text-fg",
  alert: "border-l-[5px] border-danger bg-danger/10 text-fg",
} as const;

export function Banner({ tone = "warn", className, ...props }: ComponentProps<"div"> & { tone?: keyof typeof TONES }) {
  return <div className={cn("animate-fade-in rounded-xl p-3.5 text-sm leading-relaxed", TONES[tone], className)} {...props} />;
}
