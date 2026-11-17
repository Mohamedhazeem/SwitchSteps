// Environment validation (T006): missing/invalid configuration MUST produce a
// clear startup error, never a blank screen (quickstart scenario 2).
// Firebase client config is public app configuration, not a secret (constitution IV).

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

function clean(value: string | undefined): string | undefined {
  return value && value.trim() !== "" ? value.trim() : undefined;
}

export function getFirebaseConfig(): FirebaseClientConfig {
  // Static references so Next.js can inline NEXT_PUBLIC_* values at build time.
  // (A dynamic process.env[`NEXT_PUBLIC_${name}`] lookup is NOT inlined and
  // would silently leave the browser bundle without any config.)
  const apiKey = clean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
  const authDomain = clean(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN);
  const projectId = clean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  const appId = clean(process.env.NEXT_PUBLIC_FIREBASE_APP_ID);

  const missing = (
    [
      ["NEXT_PUBLIC_FIREBASE_API_KEY", apiKey],
      ["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", authDomain],
      ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", projectId],
      ["NEXT_PUBLIC_FIREBASE_APP_ID", appId],
    ] as const
  )
    .filter(([, v]) => v === undefined)
    .map(([k]) => k);

  if (missing.length > 0) {
    throw new ConfigError(
      `SwitchSteps is missing required configuration: ${missing.join(", ")}. ` +
        `Copy .env.example to .env.local and fill in your Firebase web app config. ` +
        `These values are public app configuration, not secrets.`,
    );
  }

  if (!authDomain!.includes(projectId!)) {
    throw new ConfigError(
      `FIREBASE_AUTH_DOMAIN "${authDomain}" does not look like it belongs to project "${projectId}". ` +
        `Check your Firebase web app settings.`,
    );
  }

  return { apiKey: apiKey!, authDomain: authDomain!, projectId: projectId!, appId: appId! };
}

/**
 * Slice 1: classification used by initFirebaseSafe — only missing-configuration
 * errors degrade to "unconfigured"; every other error propagates (research D7).
 */
export const initFirebaseSafeTestHooks = {
  isMissingConfigError(err: unknown): boolean {
    return err instanceof ConfigError && /missing required configuration/i.test(err.message);
  },
};

export function getAppCheckConfig(): { siteKey?: string; debugToken?: string } {
  // Debug provider is development-only; its token is never committed (research D7).
  return {
    siteKey: clean(process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY),
    debugToken:
      process.env.NODE_ENV !== "production"
        ? clean(process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN)
        : undefined,
  };
}
