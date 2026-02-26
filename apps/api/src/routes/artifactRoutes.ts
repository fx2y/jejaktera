import { ArtifactParamsSchema, ArtifactResSchema } from "@jejaktera/shared";
import { Router } from "express";
import { getArtifactById } from "../repositories/artifactRepo.js";
import { HttpError } from "./httpError.js";
import { parseOrThrow } from "./parse.js";

export const artifactRouter: Router = Router();

artifactRouter.get("/artifact/:id", async (req, res, next) => {
  try {
    const { id } = parseOrThrow(
      ArtifactParamsSchema,
      req.params,
      "artifact id must be a positive integer",
    );
    const artifact = await getArtifactById(id);
    if (!artifact) {
      throw new HttpError(404, "artifact not found");
    }

    const payload = ArtifactResSchema.parse({
      artifact_id: artifact.id,
      receipt_id: artifact.receipt_id,
      type: artifact.type,
      title: artifact.title,
      root_sha256: artifact.root_sha256,
      scope: artifact.scope,
      owner_id: artifact.owner_id,
      wf_uuid: artifact.wf_uuid,
      function_id: artifact.function_id,
      receipts_blob_hash: artifact.receipts_blob_hash,
    });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});
