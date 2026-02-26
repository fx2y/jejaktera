import { DBOS } from "@dbos-inc/dbos-sdk";
import {
  ReceiptsResSchema,
  StartWfParamsSchema,
  StartWfReqSchema,
  StartWfResSchema,
  StepsResSchema,
  TimelineResSchema,
} from "@jejaktera/shared";
import { Router } from "express";
import {
  listWorkflowSteps,
  listAttachmentsForWorkflow,
  listReceiptBundlesForWorkflow,
} from "../repositories/workflowReadRepo.js";
import { buildTimelineGraph } from "../services/timelineAssembler.js";
import { kernelWorkflows } from "../services/workflowRegistry.js";
import { HttpError } from "./httpError.js";
import { parseOrThrow } from "./parse.js";
import { parseWorkflowId, requireWorkflowStatus } from "./workflowRouteShared.js";

export const wfRouter: Router = Router();

wfRouter.post("/wf/:type", async (req, res, next) => {
  try {
    const { type } = parseOrThrow(
      StartWfParamsSchema,
      req.params,
      "workflow type must be provided",
    );
    const body = parseOrThrow(StartWfReqSchema, req.body ?? {}, "invalid start workflow payload");
    const workflow = kernelWorkflows[type as keyof typeof kernelWorkflows];
    if (!workflow) {
      throw new HttpError(404, `workflow type not found: ${type}`);
    }

    const params: any = {};
    if (body.workflow_id) params.workflowID = body.workflow_id;
    if (body.queue_name) params.queueName = body.queue_name;
    if (body.enqueue_options) {
      params.enqueueOptions = {
        deduplicationID: body.enqueue_options.deduplicationID,
        priority: body.enqueue_options.priority,
        queuePartitionKey: body.enqueue_options.queuePartitionKey,
      };
    }

    const handle = await DBOS.startWorkflow(workflow, params)(
      body.receipt_id,
      body.delay_ms ?? 1_000,
    );
    const payload = StartWfResSchema.parse({ workflow_id: handle.workflowID });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

wfRouter.get("/wf/:id/steps", async (req, res, next) => {
  try {
    const workflowId = parseWorkflowId(req.params);
    const status = await requireWorkflowStatus(workflowId);

    const steps = await listWorkflowSteps(workflowId);
    const payload = StepsResSchema.parse({
      workflow_id: workflowId,
      status: status.status,
      steps,
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

wfRouter.get("/wf/:id/timeline", async (req, res, next) => {
  try {
    const workflowId = parseWorkflowId(req.params);
    const status = await requireWorkflowStatus(workflowId);

    const [steps, attachments] = await Promise.all([
      listWorkflowSteps(workflowId),
      listAttachmentsForWorkflow(workflowId),
    ]);

    const timeline = buildTimelineGraph(workflowId, status.status, steps, attachments);
    const payload = TimelineResSchema.parse({
      workflow_id: workflowId,
      status: status.status,
      nodes: timeline.nodes,
      edges: timeline.edges,
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

wfRouter.get("/wf/:id/receipts", async (req, res, next) => {
  try {
    const workflowId = parseWorkflowId(req.params);
    await requireWorkflowStatus(workflowId);

    const bundles = await listReceiptBundlesForWorkflow(workflowId);
    const payload = ReceiptsResSchema.parse({
      cites: [],
      excerpts: [],
      checks: [],
      bundles,
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});
