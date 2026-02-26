import { DBOS } from "@dbos-inc/dbos-sdk";
import { createHash } from "node:crypto";
import { env } from "../config/env.js";
import { createArtifact } from "../repositories/artifactRepo.js";
import { createDerivation } from "../repositories/derivationRepo.js";
import { writeReceiptBundle } from "../repositories/receiptBundleRepo.js";
import { insertSideEffectOnce } from "../repositories/sideEffectRepo.js";
import { type BlobRef, putBlob } from "../services/blobService.js";
import { NoRetryHttpClient } from "../services/noRetryHttpClient.js";

const noRetryClient = new NoRetryHttpClient();

const stepPutBlob = DBOS.registerStep(
  async (buf: Buffer, mime: string): Promise<BlobRef> => {
    return putBlob(buf, mime, DBOS.workflowID as string, DBOS.stepID as number);
  },
  { name: "put_blob" },
);

const stepCreateArtifact = DBOS.registerStep(
  async (artifact: {
    receipt_id: string;
    type: string;
    title: string;
    root_sha256: string;
    scope: "priv" | "team" | "org";
    owner_id: string;
  }): Promise<number> => {
    return createArtifact({
      ...artifact,
      wf_uuid: DBOS.workflowID as string,
      function_id: DBOS.stepID as number,
    });
  },
  { name: "create_artifact" },
);

const stepWriteDerivation = DBOS.registerStep(
  async (args: { receipt_id: string; blob_sha256: string }): Promise<number> => {
    const paramsSha = createHash("sha256").update(args.receipt_id).digest("hex");
    return createDerivation({
      transform: "ingest_receipt",
      params_sha: paramsSha,
      in_sha256: [args.blob_sha256],
      out_sha256: [args.blob_sha256],
      wf_uuid: DBOS.workflowID as string,
      function_id: DBOS.stepID as number,
    });
  },
  { name: "write_derivation" },
);

const stepWriteReceiptBundle = DBOS.registerStep(
  async (bundle: { kind: string; blob_sha256: string }): Promise<number> => {
    return writeReceiptBundle({
      ...bundle,
      wf_uuid: DBOS.workflowID as string,
      function_id: DBOS.stepID as number,
    });
  },
  { name: "write_receipt_bundle" },
);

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

export interface IngestResult {
  workflowId: string;
  artifactId: number;
  derivationId: number;
  blob: BlobRef;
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

  // 1. Put raw receipt as blob
  const buf = Buffer.from(receiptId);
  const blob = await stepPutBlob(buf, "text/plain");

  // 2. Create artifact pointing to it
  const derivationId = await stepWriteDerivation({
    receipt_id: receiptId,
    blob_sha256: blob.sha256,
  });

  // 3. Create artifact pointing to it
  const artifactId = await stepCreateArtifact({
    receipt_id: receiptId,
    type: "receipt",
    title: `Receipt ${receiptId}`,
    root_sha256: blob.sha256,
    scope: "priv",
    owner_id: "system",
  });

  // 4. Write dummy receipt bundle for timeline test
  await stepWriteReceiptBundle({
    kind: "citations",
    blob_sha256: blob.sha256,
  });

  await stepRecordSideEffectPhase1(receiptId);
  await DBOS.sleep(delayMs);
  await stepRecordSideEffectPhase2(receiptId);
  const probe = await stepProbeNoRetryHttp();

  return {
    workflowId,
    artifactId,
    derivationId,
    blob,
    probe,
  };
};

export const ingestReceiptWorkflow = DBOS.registerWorkflow(ingestReceiptWorkflowFn, {
  name: "ingest_receipt_workflow",
});
