// AuthPort adapter (T010) — parent sign-in for cloud-persisted data (FR-042).
// Sign-out/account switch are data-isolation boundaries (FR-047).

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  type User,
} from "firebase/auth";
import { initFirebase } from "./firebase";
import type { Unsubscribe } from "@/adapters/platform/lifecycle";

export interface ParentUser {
  uid: string;
  email: string | null;
}

export interface AuthPort {
  user(): Promise<ParentUser | null>;
  signIn(email: string, password: string): Promise<ParentUser>;
  signUp(email: string, password: string): Promise<ParentUser>;
  signOut(): Promise<void>;
  onChange(cb: (u: ParentUser | null) => void): Unsubscribe;
}

function toParentUser(u: User): ParentUser {
  return { uid: u.uid, email: u.email };
}

export function firebaseAuth(): AuthPort {
  const { auth } = initFirebase();

  return {
    user: () => Promise.resolve(auth.currentUser ? toParentUser(auth.currentUser) : null),
    signIn: async (email, password) => toParentUser(await signInWithEmailAndPassword(auth, email, password).then((c) => c.user)),
    signUp: async (email, password) => toParentUser(await createUserWithEmailAndPassword(auth, email, password).then((c) => c.user)),
    signOut: () => signOut(auth),
    onChange: (cb) => onAuthStateChanged(auth, (u) => cb(u ? toParentUser(u) : null)),
  };
}
