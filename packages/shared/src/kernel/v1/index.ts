import { z } from "zod";

export const StartWfParamsSchema = z
  .object({
    type: z.string().min(1),
  })
  .strict();

export const StartWfReqSchema = z
  .object({
    receipt_id: z.string().min(1),
    delay_ms: z.number().int().min(0).max(60_000).optional(),
    workflow_id: z.string().min(1).optional(),
    queue_name: z.string().min(1).optional(),
    enqueue_options: z
      .object({
        deduplication_id: z.string().optional(),
        priority: z.number().int().optional(),
        partition_key: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const StartWfResSchema = z
  .object({
    workflow_id: z.string(),
  })
  .strict();

export const WorkflowIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const WorkflowStepSchema = z
  .object({
    function_id: z.number().int().nonnegative(),
    function_name: z.string(),
    output: z.unknown().nullable(),
    error: z.unknown().nullable(),
    started_at_epoch_ms: z.number().int().nullable(),
    completed_at_epoch_ms: z.number().int().nullable(),
    child_workflow_id: z.string().nullable(),
  })
  .strict();

export const StepsResSchema = z
  .object({
    workflow_id: z.string(),
    status: z.string(),
    steps: z.array(WorkflowStepSchema),
  })
  .strict();

export const TimelineNodeSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    status: z.string(),
    output: z.unknown().nullable().optional(),
    error: z.unknown().nullable().optional(),
    started_at_epoch_ms: z.number().int().nullable().optional(),
    completed_at_epoch_ms: z.number().int().nullable().optional(),
    attachments: z
      .array(
        z.object({
          type: z.enum(["artifact", "derivation", "receipt"]),
          id: z.union([z.string(), z.number()]),
        }),
      )
      .optional(),
  })
  .strict();

export const TimelineEdgeSchema = z
  .object({
    id: z.string(),
    source: z.string(),
    target: z.string(),
  })
  .strict();

export const TimelineResSchema = z
  .object({
    workflow_id: z.string(),
    status: z.string(),
    nodes: z.array(TimelineNodeSchema),
    edges: z.array(TimelineEdgeSchema),
  })
  .strict();

export const ArtifactParamsSchema = z
  .object({
    id: z.coerce.number().int().positive(),
  })
  .strict();

export const ArtifactResSchema = z
  .object({
    artifact_id: z.number().int().positive(),
    receipt_id: z.string(),
    type: z.string().optional(),
    title: z.string().optional(),
    root_sha256: z.string(),
    scope: z.enum(["priv", "team", "org"]).optional(),
    owner_id: z.string().optional(),
    wf_uuid: z.string().optional(),
    function_id: z.number().int().optional(),
    doc_id: z.number().int().nullable().optional(),
    root_deriv_id: z.number().int().nullable().optional(),
    receipts_blob_hash: z.string().optional(), // Legacy compat
  })
  .strict();

export const ReceiptBundleSchema = z
  .object({
    id: z.number().int().positive(),
    kind: z.string(),
    blob_sha256: z.string(),
    wf_uuid: z.string(),
    function_id: z.number().int(),
  })
  .strict();

export const ReceiptBundlePayloadSchema = z
  .object({
    inputs: z.array(z.string()),
    tool_ver: z.string(),
    params_hash: z.string(),
    wf_id: z.string(),
    step_ids: z.array(z.number().int()),
    output_shas: z.array(z.string()),
  })
  .strict();

export const ReceiptsResSchema = z
  .object({
    cites: z.array(z.unknown()),
    excerpts: z.array(z.unknown()),
    checks: z.array(z.unknown()),
    bundles: z.array(ReceiptBundleSchema).optional(),
  })
  .strict();

export type StartWfParams = z.infer<typeof StartWfParamsSchema>;
export type StartWfReq = z.infer<typeof StartWfReqSchema>;
export type StartWfRes = z.infer<typeof StartWfResSchema>;
export type WorkflowIdParams = z.infer<typeof WorkflowIdParamsSchema>;
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;
export type StepsRes = z.infer<typeof StepsResSchema>;
export type TimelineNode = z.infer<typeof TimelineNodeSchema>;
export type TimelineEdge = z.infer<typeof TimelineEdgeSchema>;
export type TimelineRes = z.infer<typeof TimelineResSchema>;
export type ArtifactParams = z.infer<typeof ArtifactParamsSchema>;
export type ArtifactRes = z.infer<typeof ArtifactResSchema>;
export type ReceiptBundle = z.infer<typeof ReceiptBundleSchema>;
export type ReceiptsRes = z.infer<typeof ReceiptsResSchema>;
