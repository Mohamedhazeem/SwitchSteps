// Slice 1 — environment/config validation edge tests (TDD, before
// resolveCloudModelId in src/config/models.ts). Edge cases: missing env;
// invalid env; invalid cloud model override; initFirebaseSafe degradation.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ConfigError, getFirebaseConfig, initFirebaseSafeTestHooks } from "@/config/env";
import { resolveCloudModelId } from "@/config/models";

const VALID = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "test-api-key",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "test-project.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "test-project",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:123:web:abc",
};

function setEnv(values: Record<string, string | undefined>) {
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

describe("getFirebaseConfig (Slice 1: missing/invalid env)", () => {
  beforeEach(() => setEnv(VALID));
  afterEach(() => setEnv({ ...VALID, NEXT_PUBLIC_FIREBASE_API_KEY: undefined, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: undefined, NEXT_PUBLIC_FIREBASE_PROJECT_ID: undefined, NEXT_PUBLIC_FIREBASE_APP_ID: undefined }));

  it("accepts a complete valid config", () => {
    const cfg = getFirebaseConfig();
    expect(cfg.projectId).toBe("test-project");
  });

  it("throws a clear ConfigError naming each missing variable (not a blank screen)", () => {
    setEnv({ NEXT_PUBLIC_FIREBASE_API_KEY: undefined, NEXT_PUBLIC_FIREBASE_APP_ID: undefined });
    try {
      getFirebaseConfig();
      expect.unreachable("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigError);
      expect((err as Error).message).toContain("NEXT_PUBLIC_FIREBASE_API_KEY");
      expect((err as Error).message).toContain("NEXT_PUBLIC_FIREBASE_APP_ID");
      expect((err as Error).message).toContain(".env.example");
    }
  });

  it("rejects empty/whitespace-only values as missing", () => {
    setEnv({ NEXT_PUBLIC_FIREBASE_PROJECT_ID: "   " });
    expect(() => getFirebaseConfig()).toThrow(/PROJECT_ID/);
  });

  it("rejects an auth domain that does not belong to the project (invalid env)", () => {
    setEnv({ NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "other-app.firebaseapp.com" });
    expect(() => getFirebaseConfig()).toThrow(/does not look like it belongs to project/);
  });
});

describe("resolveCloudModelId (Slice 1: cloud model ID validation)", () => {
  const OVERRIDE = "NEXT_PUBLIC_CLOUD_MODEL_ID";

  afterEach(() => setEnv({ [OVERRIDE]: undefined }));

  it("defaults to the pinned, verified identifier (research D4)", () => {
    expect(resolveCloudModelId()).toBe("gemini-3.8-flash");
  });

  it("honours a valid override, trimmed", () => {
    setEnv({ [OVERRIDE]: "  gemini-3.5-flash-lite  " });
    expect(resolveCloudModelId()).toBe("gemini-3.5-flash-lite");
  });

  it("falls back to the pinned identifier when the override is empty", () => {
    setEnv({ [OVERRIDE]: "   " });
    expect(resolveCloudModelId()).toBe("gemini-3.8-flash");
  });

  it("throws a clear error for a malformed override rather than silently using it", () => {
    setEnv({ [OVERRIDE]: "gemini latest!!" });
    expect(() => resolveCloudModelId()).toThrow(ConfigError);
    expect(() => resolveCloudModelId()).toThrow(/NEXT_PUBLIC_CLOUD_MODEL_ID/);
  });
});

describe("initFirebaseSafe / initFirebase startup behaviour (Slice 1)", () => {
  it("exposes hooks that report missing configuration as an honest null, not a crash", () => {
    // env.ts exports the classification helper; initFirebaseSafe returns null
    // only for missing-config errors and rethrows everything else.
    expect(initFirebaseSafeTestHooks.isMissingConfigError(new ConfigError("Missing required configuration: X"))).toBe(true);
    expect(initFirebaseSafeTestHooks.isMissingConfigError(new Error("App Check is mandatory"))).toBe(false);
    expect(initFirebaseSafeTestHooks.isMissingConfigError("string error")).toBe(false);
  });
});
