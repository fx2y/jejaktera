import { DBOS } from "@dbos-inc/dbos-sdk";
import cors from "cors";
import express from "express";
import type { Server } from "node:http";
import { env } from "./config/env.js";
import { closePools } from "./db/pools.js";
import { HttpError } from "./routes/httpError.js";
import { apiRouter } from "./routes/api.js";
import "./workflows/ingestWorkflow.js";

const dbosConfigSet = (() => {
  DBOS.setConfig({
    name: "jejaktera-api",
    systemDatabaseUrl: env.systemDatabaseUrl,
    applicationVersion: "0.1.0",
    runAdminServer: false,
  });
  return true;
})();

void dbosConfigSet;

export interface StartedApp {
  server: Server;
  close: () => Promise<void>;
}

const createExpressApp = () => {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/internal/no-retry-probe", (_req, res) => {
    res.json({ ok: true, attempts: 1 });
  });

  app.use(apiRouter);

  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : "unknown error";
      res.status(500).json({ error: message });
    },
  );

  return app;
};

let activeServer: Server | undefined;

export const startApp = async (): Promise<StartedApp> => {
  if (activeServer) {
    return {
      server: activeServer,
      close: async () => {
        await stopApp();
      },
    };
  }

  await DBOS.launch();
  const app = createExpressApp();
  const server = app.listen(env.apiPort);
  activeServer = server;

  return {
    server,
    close: async () => {
      await stopApp();
    },
  };
};

export const stopApp = async (): Promise<void> => {
  if (activeServer) {
    await new Promise<void>((resolve, reject) => {
      activeServer?.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    activeServer = undefined;
  }

  if (DBOS.isInitialized()) {
    await DBOS.shutdown({ deregister: false });
  }
  await closePools();
};
