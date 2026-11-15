# Gate A — Local inference proven (qualifying hardware)

**Definition (constitution):** Gate A is proven ONLY by an actual Firebase AI Logic response whose
`inferenceSource` is `ON_DEVICE` on hardware meeting Chrome's published requirements. Mocks never count.

## Preconditions

- Chrome Desktop 148+ (stable Prompt API), supported desktop OS.
- Hardware: 16 GB RAM + ≥4 CPU cores **or** strictly >4 GB VRAM; ≥22 GB free space on the volume
  containing the Chrome profile. Re-check live docs before the run.
- `.env.local` configured; App Check initialized (production reCAPTCHA Enterprise or documented dev setup).
- Cloud fallback consent ON (Gate A exercises the real `PREFER_ON_DEVICE` path).

## Procedure

1. Open the app in the qualifying Chrome. Home → note the readiness display.
2. Tap **Prepare local AI** / start a session (user activation satisfied — research D5).
3. Observe readiness honestly: `available` / `downloadable` / `downloading` / `unavailable` — never a version string.
4. If downloadable: trigger preparation and wait (can take minutes; progress shown; never blocks the session workflow).
5. Run a session to the transition step; press **Show transition suggestion**.
6. Capture the provenance chip — MUST read exactly **"ON DEVICE · Generated on this device"**.
7. Save the raw evidence: screenshot of the chip + the app log line (metadata only).

## Evidence record (fill in)

| Field | Value |
| --- | --- |
| Date/time | |
| Device model | |
| RAM / cores | |
| GPU / VRAM | |
| Free disk (Chrome profile volume) | |
| OS version | |
| Chrome version | |
| firebase SDK version | 13.3.0 |
| Response `inferenceSource` | ON_DEVICE (paste the metadata-only log line) |

**Wording that may be used after Gate A:** "Local inference demonstrated on qualifying Chrome Desktop
hardware; the app reports the actual inference source."
