"use client";

// Chip primitive. The `source` variant drives the provenance indicator: tone
// colours are set through data-tone so the existing provenance label mapping
// (src/ui/provenance.ts) and its pinned unit tests keep working unchanged.
// Tone colour is always paired with the caller's glyph + verbatim label.

import type { ComponentProps } from "react";
import { cn } from "@/ui/lib/cn";

const SOURCE_TONE_CLASSES: Record<string, string> = {
  device: "border-device bg-device-bg",
  cloud: "border-cloud bg-cloud-bg",
  template: "border-template bg-template-bg",
  unknown: "border-unknown bg-unknown-bg",
};

export function Chip({ tone, className, ...props }: ComponentProps<"span"> & { tone?: "device" | "cloud" | "template" | "unknown" }) {
  if (!tone) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-0.5 text-sm font-semibold text-fg",
          className,
        )}
        {...props}
      />
    );
  }
  return (
    <span
      data-tone={tone}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1 text-sm font-semibold text-fg",
        "border-l-[5px]",
        SOURCE_TONE_CLASSES[tone] ?? SOURCE_TONE_CLASSES.unknown,
        className,
      )}
      {...props}
    />
  );
}
