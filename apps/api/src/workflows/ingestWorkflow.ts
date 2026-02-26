import { DBOS } from "@dbos-inc/dbos-sdk";
import { env } from "../config/env.js";
import { upsertArtifact } from "../repositories/artifactRepo.js";
import { insertSideEffectOnce } from "../repositories/sideEffectRepo.js";
import { NoRetryHttpClient } from "../services/noRetryHttpClient.js";

const noRetryClient = new NoRetryHttpClient();

const stepRecordSideEffect = DBOS.registerStep(
  async (stepName: string, receiptId: string): Promise<void> => {
    const workflowId = DBOS.workflowID;
    if (!workflowId) {
      throw new Error("step called outside workflow context");
    }
    const dedupeKey = `${workflowId}:${stepName}`;
    await insertSideEffectOnce(workflowId, stepName, { receiptId, dedupeKey });
  },
  { name: "record_side_effect" },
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
  await stepRecordSideEffect("phase_1", receiptId);
  await DBOS.sleep(delayMs);
  await stepRecordSideEffect("phase_2", receiptId);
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
