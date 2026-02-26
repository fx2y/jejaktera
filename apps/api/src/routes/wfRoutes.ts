import { DBOS } from "@dbos-inc/dbos-sdk";
import {
  ReceiptsResSchema,
  StartWfParamsSchema,
  StartWfReqSchema,
  StartWfResSchema,
  StepsResSchema,
  TimelineResSchema,
  WorkflowIdParamsSchema,
} from "@jejaktera/shared";
import { Router } from "express";
import { getWorkflowStatus, listWorkflowSteps } from "../repositories/workflowReadRepo.js";
import { buildTimelineGraph } from "../services/timelineAssembler.js";
import { kernelWorkflows } from "../services/workflowRegistry.js";
import { HttpError } from "./httpError.js";
import { parseOrThrow } from "./parse.js";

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

    const params = body.workflow_id ? { workflowID: body.workflow_id } : undefined;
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
    const { id } = parseOrThrow(WorkflowIdParamsSchema, req.params, "workflow id is required");
    const status = await getWorkflowStatus(id);
    if (!status) {
      throw new HttpError(404, "workflow not found");
    }

    const steps = await listWorkflowSteps(id);
    const payload = StepsResSchema.parse({
      workflow_id: id,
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
    const { id } = parseOrThrow(WorkflowIdParamsSchema, req.params, "workflow id is required");
    const status = await getWorkflowStatus(id);
    if (!status) {
      throw new HttpError(404, "workflow not found");
    }

    const steps = await listWorkflowSteps(id);
    const timeline = buildTimelineGraph(id, status.status, steps);
    const payload = TimelineResSchema.parse({
      workflow_id: id,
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
    const { id } = parseOrThrow(WorkflowIdParamsSchema, req.params, "workflow id is required");
    const status = await getWorkflowStatus(id);
    if (!status) {
      throw new HttpError(404, "workflow not found");
    }

    const payload = ReceiptsResSchema.parse({
      cites: [],
      excerpts: [],
      checks: [],
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});
