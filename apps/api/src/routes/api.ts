import { Router } from "express";
import { artifactRouter } from "./artifactRoutes.js";
import { wfRouter } from "./wfRoutes.js";

export const apiRouter: Router = Router();
apiRouter.use(wfRouter);
apiRouter.use(artifactRouter);
