import { DBOS, WorkflowQueue } from "@dbos-inc/dbos-sdk";
import { env } from "./config/env.js";

DBOS.setConfig({
  name: "jejaktera",
  systemDatabaseUrl: env.systemDatabaseUrl,
  applicationVersion: "0.1.0",
  runAdminServer: false,
  listenQueues: [
    new WorkflowQueue("default"),
    new WorkflowQueue("test-queue", { priorityEnabled: true }),
    new WorkflowQueue("test-partition-queue", { partitionQueue: true }),
    new WorkflowQueue("qa", { priorityEnabled: true }),
    new WorkflowQueue("fde-q", { priorityEnabled: true, partitionQueue: true }),
  ],
});
