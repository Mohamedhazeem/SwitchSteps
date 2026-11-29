"use client";

// Disclosure — one icon-led "What gets sent?" explainer, replacing six
// hand-rolled chevron SVGs. Native <details> keeps it keyboard accessible.

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/ui/lib/cn";

export function Disclosure({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <details className={cn("group rounded-xl border border-line bg-surface-soft px-3 py-2", className)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-primary-strong marker:hidden">
        {title}
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 text-sm leading-relaxed text-muted">{children}</div>
    </details>
  );
}