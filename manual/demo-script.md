# Demo scripts (T063)

## Primary demo — 30 seconds (spec §30-Second Demo Script)

| Time | Action |
| --- | --- |
| 0–4s | Open the preconfigured active session with 2 minutes remaining; countdown and warning visible. |
| 4–10s | Generate the transition plan; show the actual source chip (ON DEVICE / IN CLOUD per recorded gate evidence). |
| 10–17s | Acknowledge the save point. |
| 17–24s | Select an approved next activity. |
| 24–30s | Confirm "We started this activity"; show the recorded outcome in history. |

Seeding: `src/config/demoHousehold.ts` exports `DEMO_CONFIG` and `demoHistory(now)`; load them into
IndexedDB before recording (a small seed utility or console import of the export JSON — never
commit personal data).

## Extended demo — cloud routine review

1. Open **Weekly routine review** with the seeded history (10 completions / 5 days → gate passes).
2. Show the minimum-data gate copy and the local descriptive summary.
3. Request the cloud review (consent already enabled); show the AI report chip (AI REPORT), the
   patterns with supporting counts, the one experiment, and the uncertainty statement.
4. Show the failure path honestly (offline or unconfigured): local summary stays, retry appears,
   nothing is fabricated.

## Hardware honesty

If only Gate B evidence exists, narrate with the exact wording in `manual/gate-b.md`:
local execution is not claimed on the development machine; the app reports the actual inference source.
