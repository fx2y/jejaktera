import type { StartWfReq } from "@jejaktera/shared";

interface DbosEnqueueOptions {
  deduplicationID?: string;
  priority?: number;
  queuePartitionKey?: string;
}

export interface DbosStartWorkflowOptions {
  workflowID?: string;
  queueName?: string;
  enqueueOptions?: DbosEnqueueOptions;
}

export const toDbosStartWorkflowOptions = (body: StartWfReq): DbosStartWorkflowOptions => {
  const params: DbosStartWorkflowOptions = {};

  if (body.workflow_id) params.workflowID = body.workflow_id;
  if (body.queue_name) params.queueName = body.queue_name;
  if (body.enqueue_options) {
    const enqueueOptions: DbosEnqueueOptions = {};
    if (body.enqueue_options.deduplication_id !== undefined) {
      enqueueOptions.deduplicationID = body.enqueue_options.deduplication_id;
    }
    if (body.enqueue_options.priority !== undefined) {
      enqueueOptions.priority = body.enqueue_options.priority;
    }
    if (body.enqueue_options.partition_key !== undefined) {
      enqueueOptions.queuePartitionKey = body.enqueue_options.partition_key;
    }
    params.enqueueOptions = enqueueOptions;
  }

  return params;
};
