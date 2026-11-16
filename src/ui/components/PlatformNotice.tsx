"use client";

// PlatformNotice (Slice 10) — renders an honest disclosure when the current
// screen cannot claim local inference (narrow/mobile layout, or a desktop
// browser without the local-model API). It never states or implies that local
// inference succeeded; that is decided only by the actual response provenance.

import { useEffect, useState } from "react";
import { localExecutionNotice, type PlatformNotice as Notice } from "@/ui/platformNotice";

const NARROW_QUERY = "(max-width: 700px)";

function detectLayout(): "narrow" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const mq = typeof window.matchMedia === "function" ? window.matchMedia(NARROW_QUERY) : null;
  return mq ? (mq.matches ? "narrow" : "desktop") : window.innerWidth <= 700 ? "narrow" : "desktop";
}

export function PlatformNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const hasLocalModelApi = typeof globalThis !== "undefined" && "LanguageModel" in globalThis;
    setNotice(localExecutionNotice({ layout: detectLayout(), hasLocalModelApi }));
  }, []);

  if (!notice) return null;

  const toneClasses =
    notice.tone === "warn"
      ? "border-l-template bg-template-bg"
      : "border-l-unknown bg-unknown-bg";

  return (
    <p
      className={`animate-fade-in mt-3 rounded-xl border border-line border-l-[5px] p-3 text-sm leading-relaxed ${toneClasses}`}
      data-tone={notice.tone}
      role="note"
    >
      <span aria-hidden="true">{notice.tone === "warn" ? "⚠ " : "ℹ "}</span>
      {notice.message}
    </p>
  );
}
