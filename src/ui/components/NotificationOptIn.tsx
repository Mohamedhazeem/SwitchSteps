"use client";

// Notification opt-in (T049) — FR-017: permission requested ONLY after a user
// action that explains the benefit; denied/unsupported never blocks the
// in-app workflow (EC-18b).

import { useEffect, useState } from "react";
import { Button } from "@/ui/components/ui/Button";

type PermState = "default" | "granted" | "denied" | "unsupported";

export function NotificationOptIn() {
  const [state, setState] = useState<PermState>("default");
  const [showExplain, setShowExplain] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setState("unsupported");
      return;
    }
    setState(Notification.permission as PermState);
  }, []);

  async function request() {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setState(result as PermState);
  }

  return (
    <div>
      {state === "unsupported" && (
        <p className="mt-2 text-sm text-muted">
          Notifications aren&apos;t available in this browser. The in-app countdown and warnings work fully without them.
        </p>
      )}
      {state === "granted" && (
        <p className="mt-2 font-semibold" role="status">
          ✓ Reminders enabled (in-app workflow unchanged)
        </p>
      )}
      {state === "denied" && (
        <p className="mt-2 text-sm text-muted" role="status">
          Reminders are blocked in browser settings. The in-app countdown and warnings work fully without them.
        </p>
      )}
      {(state === "default" || showExplain) && (
        <div className="mt-2">
          <Button
            variant="secondary"
            onClick={() => {
              setShowExplain(true);
              request();
            }}
          >
            Enable reminders
          </Button>
          <p className="mt-2 text-sm text-muted">
            Reminders let the browser show a banner when the warning period starts. Everything works without them —
            SwitchSteps never relies on the browser being open.
          </p>
        </div>
      )}
    </div>
  );
}
