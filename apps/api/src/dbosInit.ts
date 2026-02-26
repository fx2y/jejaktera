import { DBOS, WorkflowQueue } from "@dbos-inc/dbos-sdk";
import { env } from "./config/env.js";

DBOS.setConfig({
  name: "jejaktera-api",
  systemDatabaseUrl: env.systemDatabaseUrl,
  applicationVersion: "0.1.0",
  runAdminServer: false,
  listenQueues: [
    new WorkflowQueue("test-queue", { priorityEnabled: true }),
    new WorkflowQueue("test-partition-queue", { partitionQueue: true }),
  ],
});
