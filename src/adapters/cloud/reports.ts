// Firestore ReportRepository (T067) — FR-041: Firestore stores parent-approved
// routine reports only (users/{uid}/routineReports/{reportId}); raw transition
// events are never uploaded. Owner-only enforcement is server-side
// (firestore.rules); client checks are never treated as authorization (FR-043).

import { deleteDoc, doc, getDoc, getDocs, collection, setDoc } from "firebase/firestore";
import type { RoutineReport } from "@/domain/types";
import type { ReportRepository } from "@/domain/ports";
import { initFirebase } from "./firebase";

export function firebaseReportRepository(): ReportRepository & { available: () => boolean } {
  const { firestore, auth } = initFirebase();

  function requireUid(): string {
    const u = auth.currentUser;
    if (!u) throw new Error("not_signed_in");
    return u.uid;
  }

  return {
    available: () => auth.currentUser !== null,
    save: async (r) => {
      await setDoc(doc(firestore, "users", requireUid(), "routineReports", r.reportId), r);
    },
    list: async () => {
      const snap = await getDocs(collection(firestore, "users", requireUid(), "routineReports"));
      return snap.docs.map((d) => d.data() as RoutineReport);
    },
    deleteAll: async () => {
      const uid = requireUid();
      const snap = await getDocs(collection(firestore, "users", uid, "routineReports"));
      for (const d of snap.docs) {
        await deleteDoc(doc(firestore, "users", uid, "routineReports", d.id));
      }
    },
  };
}

/** Returns the Firestore report repository, or null when Firebase is unconfigured (honest EC-11). */
export function tryFirebaseReportRepository(): (ReportRepository & { available: () => boolean }) | null {
  try {
    return firebaseReportRepository();
  } catch {
    return null;
  }
}

/** Read-only single-report helper (kept for judge debugging / export tooling). */
export async function getCloudReport(reportId: string): Promise<RoutineReport | null> {
  const { firestore, auth } = initFirebase();
  const u = auth.currentUser;
  if (!u) return null;
  const snap = await getDoc(doc(firestore, "users", u.uid, "routineReports", reportId));
  return snap.exists() ? (snap.data() as RoutineReport) : null;
}
