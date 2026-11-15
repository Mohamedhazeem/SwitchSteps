// Platform port: AppLifecycle (T009) — recompute triggers for FR-008
// (visibility change, focus, reload). UI subscribes; application recomputes.

export type Unsubscribe = () => void;

export interface AppLifecycle {
  onVisible(cb: () => void): Unsubscribe;
  onFocus(cb: () => void): Unsubscribe;
  /** Fires just before unload/reload so the session's persisted end timestamp is final. */
  onBeforeUnload(cb: () => void): Unsubscribe;
}

export function browserLifecycle(): AppLifecycle {
  const add = (target: Document | Window, event: string, cb: () => void): Unsubscribe => {
    target.addEventListener(event, cb);
    return () => target.removeEventListener(event, cb);
  };
  return {
    onVisible: (cb) =>
      add(document, "visibilitychange", () => {
        if (document.visibilityState === "visible") cb();
      }),
    onFocus: (cb) => add(window, "focus", cb),
    onBeforeUnload: (cb) => add(window, "beforeunload", cb),
  };
}
