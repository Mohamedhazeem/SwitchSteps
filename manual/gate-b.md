# Gate B — Cloud fallback proven on the known non-qualifying machine

**Definition (constitution):** Gate B validates the cloud-fallback path ONLY. It is NOT proof of
local inference and must never be presented as such.

## Known development machine

- Linux, 8 GB RAM, Intel i5-8250U (4 cores), Radeon 520 (2 GB VRAM).
- Fails the CPU route (needs 16 GB) and the GPU route (needs strictly >4 GB VRAM).

## Procedure

1. `.env.local` configured; App Check set up (debug provider for local dev only — token never committed).
2. Cloud fallback consent ON. Run a session to the transition step on the non-qualifying machine.
3. Press **Show transition suggestion** (real `PREFER_ON_DEVICE` request — never hard-coded cloud).
4. Capture `result.response.inferenceSource` — expected `IN_CLOUD`; the chip MUST read exactly
   **"IN CLOUD · Used cloud fallback"**.
5. Record evidence below; disclose the hardware limitation in the demo video using the exact wording.

## Evidence record (fill in)

| Field | Value |
| --- | --- |
| Date/time | |
| Machine (8 GB / i5-8250U / Radeon 520 2 GB) | |
| OS + Chrome version | |
| firebase SDK version | 13.3.0 |
| Response `inferenceSource` | IN_CLOUD |

## Required disclosure wording (verbatim)

> "This development machine does not meet Chrome's published hardware requirements for local
> inference, so this run uses Firebase AI Logic's cloud fallback. The app reports the actual
> inference source; local execution is not claimed on this machine."
