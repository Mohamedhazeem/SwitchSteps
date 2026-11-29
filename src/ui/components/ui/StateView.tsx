"use client";

// StateView — one friendly, icon-led surface for empty / error / success /
// informational states. Keeps every screen consistent and avoids dumping raw
// error strings on families. Decorative icons are aria-hidden; the text carries
// all meaning.

import type { ReactNode } from "react";
import { cn } from "@/ui/lib/cn";

type Tone = "neutral" | "success" | "warn" | "danger";

const TONES: Record<Tone, string> = {
  neutral: "",
  success: "border-primary/40 bg-primary-soft/60",
  warn: "border-warn/40 bg-warn-bg",
  danger: "border-danger/40 bg-danger/5",
};

export function StateView({
  icon,
  title,
  description,
  action,
  tone = "neutral",
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "animate-fade-in flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface-soft px-5 py-8 text-center",
        TONES[tone],
        className,
      )}
    >
      <span className="grid size-12 place-items-center rounded-2xl bg-card text-primary shadow-sm" aria-hidden="true">
        {icon}
      </span>
      <div>
        <p className="font-bold text-fg">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}