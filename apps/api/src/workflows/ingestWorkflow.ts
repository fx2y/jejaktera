import { DBOS, WorkflowQueue } from "@dbos-inc/dbos-sdk";
import { createHash } from "node:crypto";
import { env } from "../config/env.js";
import { createArtifact } from "../repositories/artifactRepo.js";
import { createDerivation } from "../repositories/derivationRepo.js";
import { createDoc } from "../repositories/docRepo.js";
import { writeReceiptBundle } from "../repositories/receiptBundleRepo.js";
import { insertSideEffectOnce } from "../repositories/sideEffectRepo.js";
import { type BlobRef, putBlob } from "../services/blobService.js";
import { NoRetryHttpClient } from "../services/noRetryHttpClient.js";
import { resolveSource } from "../services/sourceAdapter.js";
import { parseDocumentWorkflow } from "./parseWorkflow.js";

const noRetryClient = new NoRetryHttpClient();

export const stepResolveSource = DBOS.registerStep(
  async (receiptId: string): Promise<{ bytes: Buffer; mime: string; filename: string }> => {
    return resolveSource(receiptId);
  },
  { name: "resolve_source" },
);

export const stepHashBytes = DBOS.registerStep(
  async (
    buf: Buffer,
    filename: string,
  ): Promise<{ sha256: string; mime: string; size: number }> => {
    const sha256 = createHash("sha256").update(buf).digest("hex");
    // Simple mime sniff by extension
    const mime = filename.endsWith(".pdf")
      ? "application/pdf"
      : filename.endsWith(".txt")
        ? "text/plain"
        : "application/octet-stream";
    return { sha256, mime, size: buf.length };
  },
  { name: "hash_bytes" },
);

export const stepPutBlob = DBOS.registerStep(
  async (buf: Buffer, meta: { sha256: string; mime: string }): Promise<BlobRef> => {
    return putBlob(buf, meta.mime, DBOS.workflowID as string, DBOS.stepID as number);
  },
  { name: "put_blob" },
);

export const stepWriteDocRows = DBOS.registerStep(
  async (args: {
    tenant_id: string;
    filename: string;
    sha256: string;
    size: number;
    mime: string;
    receipt_id: string;
  }): Promise<{ doc_id: number; artifact_id: number }> => {
    const wfUuid = DBOS.workflowID as string;
    const functionId = DBOS.stepID as number;

    // 1. Create doc row
    const docId = await createDoc({
      tenant_id: args.tenant_id,
      source_sha256: args.sha256,
      filename: args.filename,
      wf_uuid: wfUuid,
      function_id: functionId,
    });

    // 2. Create raw artifact
    const artifactId = await createArtifact({
      receipt_id: args.receipt_id,
      type: "raw",
      title: args.filename,
      root_sha256: args.sha256,
      scope: "priv",
      owner_id: args.tenant_id,
      wf_uuid: wfUuid,
      function_id: functionId,
      doc_id: docId,
    });

    // 3. Write derivation (L0)
    await createDerivation({
      transform: "ingest_document",
      params_sha: createHash("sha256").update(args.receipt_id).digest("hex"),
      in_sha256: [args.sha256],
      out_sha256: [args.sha256],
      wf_uuid: wfUuid,
      function_id: functionId,
    });

    // 4. Write receipt bundle
    await writeReceiptBundle({
      kind: "ingest_receipt",
      blob_sha256: args.sha256,
      wf_uuid: wfUuid,
      function_id: functionId,
    });

    return { doc_id: docId, artifact_id: artifactId };
  },
  { name: "write_doc_rows" },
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
  docId: number;
  parseWorkflowId: string;
  blob: BlobRef;
  probe: {
    ok: boolean;
    attempts: number;
  };
}

const ingestDocumentWorkflowFn = async (
  receiptId: string,
  delayMs = 1_000,
): Promise<IngestResult> => {
  const workflowId = DBOS.workflowID;
  if (!workflowId) {
    throw new Error("workflow id unavailable");
  }

  // 1. Source Adapter: Resolve receipt_id to bytes
  const source = await stepResolveSource(receiptId);

  // 2. Hash and sniff
  const meta = await stepHashBytes(source.bytes, source.filename);

  // 3. CAS put blob
  const blob = await stepPutBlob(source.bytes, meta);

  // 4. Write Doc rows and Artifacts
  const { doc_id: docId, artifact_id: artifactId } = await stepWriteDocRows({
    tenant_id: "system",
    filename: source.filename,
    sha256: meta.sha256,
    size: meta.size,
    mime: meta.mime,
    receipt_id: receiptId,
  });

  // 5. Enqueue parse branch
  const childWfId = `${workflowId}:parse`;
  const parseHandle = await DBOS.startWorkflow(parseDocumentWorkflow, {
    workflowID: childWfId,
    queueName: "parse_q",
  })(docId, artifactId);
  const parseWorkflowId = parseHandle.workflowID;

  // Maintain existing placeholders for integration test compatibility if needed
  await stepRecordSideEffectPhase1(receiptId);
  await DBOS.sleep(delayMs);
  await stepRecordSideEffectPhase2(receiptId);
  const probe = await stepProbeNoRetryHttp();

  return {
    workflowId,
    artifactId,
    docId,
    parseWorkflowId,
    blob,
    probe,
  };
};

export const ingestDocumentWorkflow = DBOS.registerWorkflow(ingestDocumentWorkflowFn, {
  name: "ingest_document_workflow",
});

// Alias for legacy compat during transition
export const ingestReceiptWorkflow = ingestDocumentWorkflow;
