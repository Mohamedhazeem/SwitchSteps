// Cloud Routine Analyst adapter (T055) — Job B: ONLY_IN_CLOUD instance with an
// explicit inCloudParams.model (research D2/D4). Receives the aggregate payload
// only (contracts §3); never raw events. Throws on failure — the use case owns
// the honest fallback (FR-034).

import { resolveCloudModelId } from "@/config/models";
import type { RoutineReport } from "@/domain/types";
import { toAggregatePayload, type AggregatePayload, type RoutineAnalyst } from "@/domain/ports";
import { validateRoutineReport } from "@/domain/validation/routineReport";

export type { AggregatePayload, RoutineAnalyst, toAggregatePayload };

export class FirebaseCloudAnalyst implements RoutineAnalyst {
  async analyze(payload: AggregatePayload): Promise<RoutineReport> {
    const { getAI, getGenerativeModel, GoogleAIBackend } = await import("firebase/ai");
    const { initFirebase } = await import("@/adapters/cloud/firebase");
    const { app } = initFirebase();
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, {
      mode: "ONLY_IN_CLOUD" as never,
      inCloudParams: {
        model: resolveCloudModelId(), // explicit + validated, never the SDK default (research D4)
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "object",
            required: ["summary", "patterns", "experiment", "uncertaintyStatement"],
            properties: {
              summary: { type: "string" },
              patterns: {
                type: "array",
                items: {
                  type: "object",
                  required: ["description", "supportingCount"],
                  properties: { description: { type: "string" }, supportingCount: { type: "number" } },
                },
              },
              experiment: { type: "string" },
              uncertaintyStatement: { type: "string" },
            },
            additionalProperties: false,
          },
        },
      },
    } as never);

    const prompt =
      "You are the SwitchSteps routine analyst. Interpret aggregate transition statistics. " +
      "Use qualified wording (may be associated with; worth trying). Never claim causality, " +
      "diagnosis, certainty, or guaranteed improvement. Return JSON only matching the schema.\n" +
      `Aggregate payload: ${JSON.stringify(payload)}`;

    const result = await model.generateContent(prompt);
    const response = result.response as unknown as { text: string };
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(response.text);
    } catch {
      parsed = null;
    }
    const validation = validateRoutineReport(parsed, {
      windowDays: payload.windowDays as import("@/domain/types").ReportingWindowDays,
      sampleSize: payload.sampleSize,
      distinctDays: payload.distinctActiveDays,
    });
    if (!validation.ok) {
      throw new Error(`report_validation_failed:${validation.reason}`);
    }
    return {
      reportId: "",
      requestId: "", // filled by the use case (FR-035 idempotency)
      summary: validation.report.summary,
      patterns: validation.report.patterns,
      experiment: validation.report.experiment,
      windowDays: payload.windowDays as import("@/domain/types").ReportingWindowDays,
      sampleSize: payload.sampleSize,
      distinctDays: payload.distinctActiveDays,
      uncertaintyStatement: validation.report.uncertaintyStatement,
      provenance: "ai_report",
      createdAt: Date.now(),
    };
  }
}
