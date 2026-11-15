// IndexedDB adapter (T012) — schema per data-model.md. Forward-only additive
// migrations; migration failure surfaces an explicit recovery state and corrupt
// records are quarantined, never destroyed (FR-037, EC-28…31).

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { TransitionEvent } from "@/domain/types";

export const IDB_VERSION = 1;
export const DB_NAME = "switchsteps";

interface SwitchStepsDBSchema extends DBSchema {
  config: { key: string; value: unknown };
  sessions: { key: string; value: unknown; indexes: { state: string } };
  events: { key: string; value: unknown; indexes: { sessionId: string; at: number; idempotencyKey: string } };
  aggregates: { key: number; value: unknown };
  reports: { key: string; value: unknown };
  pendingReviewRequests: { key: string; value: unknown };
  quarantine: { key: string; value: unknown };
}

export type SwitchStepsDB = IDBPDatabase<SwitchStepsDBSchema>;

export interface QuarantineRecord {
  store: string;
  key: string;
  reason: string;
  quarantinedAt: number;
  raw: unknown;
}

/** Forward-only migration registry. v1 is the initial schema. */
const MIGRATIONS: readonly ((db: IDBPDatabase<SwitchStepsDBSchema>, oldVersion: number) => void)[] = [
  // v0 → v1: initial stores and indexes.
  (db) => {
    const sessions = db.createObjectStore("sessions", { keyPath: "sessionId" });
    sessions.createIndex("state", "state");

    const events = db.createObjectStore("events", { keyPath: "eventId" });
    events.createIndex("sessionId", "sessionId");
    events.createIndex("at", "at");
    events.createIndex("idempotencyKey", "idempotencyKey", { unique: true });

    db.createObjectStore("config", { keyPath: "id" });
    db.createObjectStore("aggregates", { keyPath: "windowDays" });
    db.createObjectStore("reports", { keyPath: "reportId" });
    db.createObjectStore("pendingReviewRequests", { keyPath: "requestId" });
    db.createObjectStore("quarantine", { keyPath: "id", autoIncrement: true });
  },
];

export async function openDatabase(name = DB_NAME): Promise<SwitchStepsDB> {
  return openDB<SwitchStepsDBSchema>(name, IDB_VERSION, {
    upgrade(db, oldVersion, _oldTxn, _newTxn) {
      // Forward-only, additive (FR-037). A failure here throws an explicit
      // error that the app surfaces as a recovery state, never silent loss.
      for (let v = oldVersion; v < MIGRATIONS.length; v++) {
        try {
          MIGRATIONS[v]!(db, v);
        } catch (err) {
          throw new Error(
            `Local database migration ${v + 1} failed; data left untouched. Recovery required. Cause: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }
    },
    blocked() {
      // Another tab holds an older version open — EC-26 conflict resolution
      // surfaces this in the UI instead of duplicating active sessions.
    },
  });
}

/**
 * Idempotent event append (FR-038): returns "stored" or "duplicate" based on
 * the unique idempotencyKey index — duplicate writes are no-ops.
 */
export async function putEvent(db: SwitchStepsDB, event: TransitionEvent): Promise<"stored" | "duplicate"> {
  const existing = await db.getKeyFromIndex("events", "idempotencyKey", event.idempotencyKey);
  if (existing !== undefined) return "duplicate";
  await db.put("events", event);
  return "stored";
}

const NON_TERMINAL_STATES = ["CONFIGURED", "ACTIVE", "WARNING_DUE", "SAVE_POINT_PENDING", "PROGRESS_CONFIRMED", "ALTERNATIVE_SELECTION"];

/**
 * T070: atomic check-and-claim inside ONE readwrite transaction over the
 * sessions store — IndexedDB transaction atomicity makes cross-tab races
 * resolve deterministically to "conflict" (FR-039, EC-26).
 */
export async function claimActiveSession(
  db: SwitchStepsDB,
  session: unknown,
): Promise<"claimed" | "conflict"> {
  const tx = db.transaction("sessions", "readwrite");
  const store = tx.objectStore("sessions");
  const all = (await store.getAll()) as unknown[];
  const hasActive = all.some((raw) => {
    const s = raw as { state?: string };
    return typeof s?.state === "string" && NON_TERMINAL_STATES.includes(s.state);
  });
  if (hasActive) {
    await tx.done.catch(() => undefined);
    return "conflict";
  }
  await store.put(session as never);
  await tx.done;
  return "claimed";
}

/**
 * Read a record through a validator; on validation failure move the raw record
 * to quarantine (never destroy user data, FR-037) and return null.
 */
/** String-keyed stores that can be quarantined from. */
export type QuarantineableStore = "config" | "sessions" | "events" | "reports" | "pendingReviewRequests";

export async function quarantineRecord<T>(
  db: SwitchStepsDB,
  store: QuarantineableStore,
  key: string,
  validate: (raw: unknown) => T,
): Promise<{ record: T | null; quarantined: boolean }> {
  // idb's per-store overloads don't accept a union store name; quarantine reads
  // are untyped by design (they handle records that fail typed validation).
  const raw = (await (db.get as unknown as (s: string, k: string | number) => Promise<unknown>)(
    store,
    key,
  )) as unknown;
  if (raw === undefined || raw === null) return { record: null, quarantined: false };
  try {
    return { record: validate(raw), quarantined: false };
  } catch (err) {
    const q: QuarantineRecord & { reason: string } = {
      store,
      key: String(key),
      reason: err instanceof Error ? err.message : String(err),
      quarantinedAt: Date.now(),
      raw,
    };
    await db.put("quarantine", q);
    return { record: null, quarantined: true };
  }
}
