import { DBOS, WorkflowQueue } from "@dbos-inc/dbos-sdk";
import type { DbosQueueDefinition } from "./config/dbosQueues.js";
import { dbosQueueDefinitions } from "./config/dbosQueues.js";
import { env } from "./config/env.js";

const toWorkflowQueue = ({
  name,
  priorityEnabled,
  partitionQueue,
}: DbosQueueDefinition): WorkflowQueue => {
  const options: { priorityEnabled?: boolean; partitionQueue?: boolean } = {};
  if (priorityEnabled !== undefined) {
    options.priorityEnabled = priorityEnabled;
  }
  if (partitionQueue !== undefined) {
    options.partitionQueue = partitionQueue;
  }
  if (Object.keys(options).length === 0) {
    return new WorkflowQueue(name);
  }
  return new WorkflowQueue(name, options);
};

DBOS.setConfig({
  name: "jejaktera",
  systemDatabaseUrl: env.systemDatabaseUrl,
  applicationVersion: "0.1.0",
  runAdminServer: false,
  listenQueues: dbosQueueDefinitions.map(toWorkflowQueue),
});
