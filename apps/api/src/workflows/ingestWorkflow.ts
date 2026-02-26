import { DBOS } from "@dbos-inc/dbos-sdk";
import { env } from "../config/env.js";
import { upsertArtifact } from "../repositories/artifactRepo.js";
import { insertSideEffectOnce } from "../repositories/sideEffectRepo.js";
import { NoRetryHttpClient } from "../services/noRetryHttpClient.js";

const noRetryClient = new NoRetryHttpClient();

const createRecordSideEffectStep = (functionName: string, stepName: string) =>
  DBOS.registerStep(
    async (receiptId: string): Promise<void> => {
      const workflowId = DBOS.workflowID;
      if (!workflowId) {
        throw new Error("step called outside workflow context");
      }
      const dedupeKey = `${workflowId}:${stepName}`;
      await insertSideEffectOnce(workflowId, stepName, { receiptId, dedupeKey });
    },
    { name: functionName },
  );

const stepRecordSideEffectPhase1 = createRecordSideEffectStep(
  "record_side_effect_phase_1",
  "phase_1",
);
const stepRecordSideEffectPhase2 = createRecordSideEffectStep(
  "record_side_effect_phase_2",
  "phase_2",
);

const stepProbeNoRetryHttp = DBOS.registerStep(
  async (): Promise<{ ok: boolean; attempts: number }> => {
    return noRetryClient.getJson<{ ok: boolean; attempts: number }>(
      `${env.apiBaseUrl}/internal/no-retry-probe`,
    );
  },
  { name: "probe_no_retry_http" },
);

const stepUpsertArtifact = DBOS.registerStep(
  async (receiptId: string): Promise<number> => {
    const artifact = await upsertArtifact(receiptId);
    return artifact.id;
  },
  { name: "upsert_artifact" },
);

export interface IngestResult {
  workflowId: string;
  artifactId: number;
  probe: {
    ok: boolean;
    attempts: number;
  };
}

const ingestReceiptWorkflowFn = async (
  receiptId: string,
  delayMs = 1_000,
): Promise<IngestResult> => {
  const workflowId = DBOS.workflowID;
  if (!workflowId) {
    throw new Error("workflow id unavailable");
  }

  const artifactId = await stepUpsertArtifact(receiptId);
  await stepRecordSideEffectPhase1(receiptId);
  await DBOS.sleep(delayMs);
  await stepRecordSideEffectPhase2(receiptId);
  const probe = await stepProbeNoRetryHttp();

  return {
    workflowId,
    artifactId,
    probe,
  };
};

export const ingestReceiptWorkflow = DBOS.registerWorkflow(ingestReceiptWorkflowFn, {
  name: "ingest_receipt_workflow",
});
