import { ingestReceiptWorkflow } from "../workflows/ingestWorkflow.js";

export const kernelWorkflows = {
  ingest: ingestReceiptWorkflow,
} as const;

export type KernelWorkflowType = keyof typeof kernelWorkflows;
