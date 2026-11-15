// Shared use-case dependencies (T023) — ports per contracts/ports.md.
import type { Clock, Repositories } from "@/domain/ports";

export interface SessionDeps {
  repos: Repositories;
  clock: Clock;
  newId: () => string;
}

export type DispatchResult =
  | { ok: true; session: import("@/domain/types").Session; events: import("@/domain/types").TransitionEvent[] }
  | { ok: false; reason: string; duplicate?: boolean };
