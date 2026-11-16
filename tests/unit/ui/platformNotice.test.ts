// Slice 10 — platform disclosure: honest messaging about where inference can
// run. This is NOT provenance (provenance always comes from the actual response
// inferenceSource); it only states what the current screen can and cannot claim.
import { describe, expect, it } from "vitest";
import {
  localExecutionNotice,
  NARROW_LAYOUT_MESSAGE,
  NO_LOCAL_API_MESSAGE,
} from "@/ui/platformNotice";

describe("localExecutionNotice (Slice 10)", () => {
  it("discloses cloud-only fallback on a narrow viewport (never claims local execution)", () => {
    const notice = localExecutionNotice({ layout: "narrow", hasLocalModelApi: true });
    expect(notice).not.toBeNull();
    expect(notice?.tone).toBe("warn");
    expect(notice?.message).toBe(NARROW_LAYOUT_MESSAGE);
    expect(notice?.message).toMatch(/not claimed/i);
  });

  it("narrow viewport takes precedence even if the API is present", () => {
    const notice = localExecutionNotice({ layout: "narrow", hasLocalModelApi: false });
    expect(notice?.message).toBe(NARROW_LAYOUT_MESSAGE);
  });

  it("desktop without the local model API explains template/cloud fallback honestly", () => {
    const notice = localExecutionNotice({ layout: "desktop", hasLocalModelApi: false });
    expect(notice).not.toBeNull();
    expect(notice?.message).toBe(NO_LOCAL_API_MESSAGE);
    expect(notice?.message).toMatch(/not claimed/i);
  });

  it("desktop with the local model API shows no disclosure", () => {
    expect(localExecutionNotice({ layout: "desktop", hasLocalModelApi: true })).toBeNull();
  });

  it("never asserts that local inference succeeded", () => {
    for (const layout of ["narrow", "desktop"] as const) {
      for (const hasLocalModelApi of [true, false]) {
        const notice = localExecutionNotice({ layout, hasLocalModelApi });
        if (!notice) continue;
        expect(notice.message).not.toMatch(/generated on this device|on device ·/i);
        expect(notice.message).toMatch(/not claimed|template|cloud/i);
      }
    }
  });
});