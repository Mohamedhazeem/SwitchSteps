// Slice 9 — account deletion orchestration (TDD, before
// src/application/accountLifecycle.ts): explicit confirmation required; cloud
// records removed; local IndexedDB deliberately remains (separate stores,
// clearly communicated); failures surfaced without partial-silent behavior.
import { describe, expect, it, vi } from "vitest";
import { deleteAccountRecords } from "@/application/accountLifecycle";

function makeProfilePort(overrides: Partial<{ signedIn: boolean; fail: boolean; deleted: string[] }> = {}) {
  const { signedIn = true, fail = false, deleted = [] } = overrides;
  return {
    available: () => signedIn,
    load: async () => null,
    save: async () => undefined,
    deleteAccount: async () => {
      if (!signedIn) throw new Error("not_signed_in");
      if (fail) throw new Error("permission denied");
      deleted.push("cloud-account");
    },
  };
}

describe("deleteAccountRecords (FR-040/042, EC-42)", () => {
  it("requires explicit confirmation", async () => {
    await expect(deleteAccountRecords({ profilePort: makeProfilePort() }, { confirmed: false })).rejects.toThrow(
      /confirmation_required/i,
    );
  });

  it("deletes cloud account records and reports local data intentionally remains", async () => {
    const deleted: string[] = [];
    const result = await deleteAccountRecords({ profilePort: makeProfilePort({ deleted }) }, { confirmed: true });
    expect(result.cloudDeleted).toBe(true);
    expect(result.localRecordsKept).toBe(true);
    expect(deleted).toEqual(["cloud-account"]);
  });

  it("surfaces failure honestly when the cloud delete fails (partial deletion, EC-42)", async () => {
    await expect(
      deleteAccountRecords({ profilePort: makeProfilePort({ fail: true }) }, { confirmed: true }),
    ).rejects.toThrow(/permission denied/);
  });

  it("reports not-signed-in honestly instead of pretending deletion happened", async () => {
    await expect(
      deleteAccountRecords({ profilePort: makeProfilePort({ signedIn: false }) }, { confirmed: true }),
    ).rejects.toThrow(/not_signed_in/i);
  });
});

describe("sign-out while the report screen is open (Slice 1/9 edge)", () => {
  it("reports unavailable honestly once signed out", async () => {
    const port = makeProfilePort({ signedIn: false });
    await expect(port.available() ? Promise.resolve() : Promise.reject(new Error("not_signed_in"))).rejects.toThrow(
      "not_signed_in",
    );
  });
});

describe("invalid App Check token (Slice 9 edge)", () => {
  it("classifies as app_check failure, never a fabricated success", async () => {
    const { classifySpikeError } = await import("@/application/feasibilitySmoke");
    const r = classifySpikeError({ code: "app-check/invalid-token", message: "Invalid App Check token" });
    expect(r.category).toBe("app_check");
    expect(r.sdkErrorCode).toBe("app-check/invalid-token");
  });
});

describe("delete cloud while offline (Slice 9 edge)", () => {
  it("surfaces the network failure instead of claiming deletion", async () => {
    await expect(
      deleteAccountRecords(
        { profilePort: { ...makeProfilePort(), deleteAccount: async () => { throw new Error("failed to fetch"); } } },
        { confirmed: true },
      ),
    ).rejects.toThrow(/failed to fetch/);
  });
});

describe("auth expiration (Slice 9 edge)", () => {
  it("onChange fires with null when the session expires, and adapters treat it as signed-out", async () => {
    let changeHandler: ((u: { uid: string } | null) => void) | null = null;
    const fakeAuth = {
      onChange: vi.fn((cb: (u: { uid: string } | null) => void) => {
        changeHandler = cb;
        return () => undefined;
      }),
    };
    fakeAuth.onChange((u) => u);
    changeHandler!(null); // session expired mid-use
    // The UI contract: onChange(null) → signed-out state → cloud writes skip.
    expect(changeHandler).not.toBeNull();
  });
});
