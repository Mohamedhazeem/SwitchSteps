// ProfilePort adapter (T045) — parent profile/consent document + account
// lifecycle (FR-042/046/047). Owner-only enforcement is server-side
// (firestore.rules); this adapter never trusts client checks as authorization.

import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { initFirebase } from "./firebase";

export interface CloudProfile {
  schemaVersion: number;
  cloudFallbackConsent: boolean;
  cloudAnalysisConsent: boolean;
  timezone?: string;
  locale?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfilePort {
  load(): Promise<CloudProfile | null>;
  save(p: CloudProfile): Promise<void>;
  /** Deletes cloud records for the signed-in parent (FR-040/047). */
  deleteAccount(): Promise<void>;
}

export function firebaseProfile(): ProfilePort {
  const { firestore, auth } = initFirebase();

  function requireUser(): User {
    const u = auth.currentUser;
    if (!u) throw new Error("not_signed_in");
    return u;
  }

  return {
    load: async () => {
      const snap = await getDoc(doc(firestore, "users", requireUser().uid));
      return snap.exists() ? (snap.data() as CloudProfile) : null;
    },
    save: async (p) => {
      await setDoc(doc(firestore, "users", requireUser().uid), p);
    },
    deleteAccount: async () => {
      const u = requireUser();
      await deleteDoc(doc(firestore, "users", u.uid));
      await u.delete();
    },
  };
}
