"use client";

// useDialogFocus — focus management for inline confirmation dialogs.
//
// On open: focus the dialog container (which must carry tabIndex={-1}) so its
// accessible name is announced, and trap Tab inside it while active.
// On close: restore focus to an explicit return target (kept mounted but hidden
// while open) or the previously focused element, if still in the document.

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
    const container = containerRef.current;
    container?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !container) return;
      const focusables = [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === container)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    container?.addEventListener("keydown", onKeyDown);

    return () => {
      container?.removeEventListener("keydown", onKeyDown);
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