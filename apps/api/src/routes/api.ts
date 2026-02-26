import { DBOS } from "@dbos-inc/dbos-sdk";
import { Router } from "express";
import { getSideEffectCounts } from "../repositories/sideEffectRepo.js";
import { listWorkflowTimeline } from "../repositories/timelineRepo.js";
import { hybridSearch } from "../services/searchService.js";
import { ingestReceiptWorkflow } from "../workflows/ingestWorkflow.js";

interface IngestBody {
  receiptId?: unknown;
  delayMs?: unknown;
  workflowId?: unknown;
}

export const apiRouter: Router = Router();

apiRouter.post("/workflows/ingest", async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as IngestBody;
    if (typeof body.receiptId !== "string" || body.receiptId.length < 1) {
      res.status(400).json({ error: "receiptId is required" });
      return;
    }

    const delayMs = typeof body.delayMs === "number" ? body.delayMs : 1_000;
    const workflowId = typeof body.workflowId === "string" ? body.workflowId : null;
    const params = workflowId ? { workflowID: workflowId } : undefined;
    const handle = await DBOS.startWorkflow(ingestReceiptWorkflow, params)(body.receiptId, delayMs);

    res.json({ workflowId: handle.workflowID });
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/workflows/:workflowId", async (req, res, next) => {
  try {
    const workflowId = req.params.workflowId;
    if (!workflowId) {
      res.status(400).json({ error: "workflowId is required" });
      return;
    }

    const status = await DBOS.getWorkflowStatus(workflowId);
    if (!status) {
      res.status(404).json({ error: "workflow not found" });
      return;
    }

    let result: unknown;
    if (status.status === "SUCCESS") {
      result = await DBOS.getResult(workflowId, 0);
    }

    const sideEffects = await getSideEffectCounts(workflowId);
    res.json({
      workflowId,
      status: status.status,
      sideEffects,
      result,
    });
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/timeline", async (req, res, next) => {
  try {
    const rawLimit = req.query.limit;
    const limit = typeof rawLimit === "string" ? Number.parseInt(rawLimit, 10) : 20;
    const items = await listWorkflowTimeline(Number.isNaN(limit) ? 20 : limit);
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

apiRouter.get("/search", async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    if (!q) {
      res.status(400).json({ error: "q is required" });
      return;
    }

    const results = await hybridSearch(q, [0, 0, 0], 10);
    res.json({ items: results });
  } catch (error) {
    next(error);
  }
});
