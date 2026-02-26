export interface DbosQueueDefinition {
  name: string;
  priorityEnabled?: boolean;
  partitionQueue?: boolean;
}

export const dbosQueueDefinitions: readonly DbosQueueDefinition[] = [
  { name: "default" },
  { name: "test-queue", priorityEnabled: true },
  { name: "test-partition-queue", partitionQueue: true },
  { name: "qa", priorityEnabled: true },
  { name: "fde-q", priorityEnabled: true, partitionQueue: true },
  { name: "parse_q", priorityEnabled: true },
];

export const dbosQueueNames = dbosQueueDefinitions.map((queue) => queue.name);
