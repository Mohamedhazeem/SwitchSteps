"use client";

// useDialogFocus (Slice 10) — focus management for inline confirmation dialogs.
//
// On open: focus the dialog container itself (which must carry tabIndex={-1})
// so assistive tech announces its accessible name; Tab then moves into it.
// On close: restore focus to an explicit return target (the trigger, kept
// mounted but hidden while open) or, failing that, the previously focused
// element — but only if it is still in the document.

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function firstFocusable(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
}

export function useDialogFocus<T extends HTMLElement>(
  active: boolean,
  restoreRef?: RefObject<HTMLElement | null>,
): RefObject<T | null> {
  const containerRef = useRef<T>(null);
  const previousRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!active) return;

    previousRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    containerRef.current?.focus();

    return () => {
      const explicit = restoreRef?.current;
      let target: HTMLElement | null = null;
      if (explicit && document.contains(explicit)) {
        target = firstFocusable(explicit) ?? explicit;
      } else if (previousRef.current && document.contains(previousRef.current)) {
        target = previousRef.current;
      }
      target?.focus();
    };
  }, [active, restoreRef]);

  return containerRef;
}