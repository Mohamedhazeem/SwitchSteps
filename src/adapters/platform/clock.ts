// Platform adapter: Clock (T009) — implements the domain-owned Clock port
// (src/domain/ports.ts) with the browser/system clock. Injectable doubles exist
// for time tests (EC-15…17, FR-008/018).

import type { Clock, LocalDate } from "@/domain/ports";

export type { Clock, LocalDate };

export function systemClock(): Clock {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  });

  return {
    now: () => Date.now(),
    timezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    utcOffsetMinutes: (epochMs) => -new Date(epochMs ?? Date.now()).getTimezoneOffset(),
    localDate: (epochMs) => {
      const ms = epochMs ?? Date.now();
      const d = new Date(ms);
      const parts = formatter.formatToParts(d);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      return {
        isoDate: `${get("year")}-${String(get("month")).padStart(2, "0")}-${String(get("day")).padStart(2, "0")}`,
        year: get("year"),
        month: get("month"),
        day: get("day"),
        hour: get("hour") % 24,
      };
    },
  };
}
