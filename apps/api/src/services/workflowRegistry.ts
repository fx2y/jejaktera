import { ingestDocumentWorkflow } from "../workflows/ingestWorkflow.js";

export const kernelWorkflows = {
  ingest: ingestDocumentWorkflow,
} as const;

export type KernelWorkflowType = keyof typeof kernelWorkflows;
