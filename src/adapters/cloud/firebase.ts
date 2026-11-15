// Firebase bootstrap (T010) — research.md D7: App Check enforcement is REQUIRED
// for Firebase AI Logic (since 2026-11-02). Initialize App Check before any AI
// request. The debug provider is development-only and its token is never committed
// (it arrives via NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN in .env.local).

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { ConfigError, getAppCheckConfig, getFirebaseConfig } from "@/config/env";

export interface FirebaseContext {
  app: FirebaseApp;
  auth: Auth;
  firestore: Firestore;
  appCheck: AppCheck | null;
}

let cached: FirebaseContext | null = null;

/** Returns the context or null when configuration is missing (honest EC-11 degradation). */
export function initFirebaseSafe(): FirebaseContext | null {
  try {
    return initFirebase();
  } catch (err) {
    if (err instanceof ConfigError && /missing required configuration/i.test(err.message)) {
      return null; // unconfigured environment — callers surface this honestly
    }
    throw err;
  }
}

export function initFirebase(): FirebaseContext {
  if (cached) return cached;

  const cfg = getFirebaseConfig();
  const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
  const auth = getAuth(app);
  const firestore = getFirestore(app);
  const appCheck = initAppCheck(app);

  cached = { app, auth, firestore, appCheck };
  return cached;
}

function initAppCheck(app: FirebaseApp): AppCheck | null {
  const checkCfg = getAppCheckConfig();
  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction) {
    if (!checkCfg.siteKey) {
      throw new ConfigError(
        "App Check is mandatory for Firebase AI Logic (research.md D7). " +
          "Set NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY (reCAPTCHA Enterprise).",
      );
    }
    return initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(checkCfg.siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  if (checkCfg.debugToken) {
    // Documented debug-provider flow: set the global BEFORE initializeAppCheck.
    // Development only — the token lives in .env.local and is never committed.
    (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      checkCfg.debugToken;
  }

  if (!checkCfg.siteKey && !checkCfg.debugToken) {
    // Template-only local development without App Check configured is allowed;
    // AI requests will surface App Check failures honestly (EC-11).
    return null;
  }

  return initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(checkCfg.siteKey ?? "debug-only-placeholder"),
    isTokenAutoRefreshEnabled: true,
  });
}
