import { WorkflowIdParamsSchema } from "@jejaktera/shared";
import { getWorkflowStatus, type WorkflowStatusRow } from "../repositories/workflowReadRepo.js";
import { HttpError } from "./httpError.js";
import { parseOrThrow } from "./parse.js";

export const parseWorkflowId = (params: unknown): string => {
  const { id } = parseOrThrow(WorkflowIdParamsSchema, params, "workflow id is required");
  return id;
};

export const requireWorkflowStatus = async (workflowId: string): Promise<WorkflowStatusRow> => {
  const status = await getWorkflowStatus(workflowId);
  if (!status) {
    throw new HttpError(404, "workflow not found");
  }
  return status;
};
