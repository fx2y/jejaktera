import {
  ReceiptsResSchema,
  StartWfReqSchema,
  StartWfResSchema,
  StepsResSchema,
  TimelineResSchema,
} from "@jejaktera/shared";
import { describe, expect, it } from "vitest";

describe("kernel dto v1", () => {
  it("accepts snake_case start payload and response", () => {
    const req = StartWfReqSchema.parse({
      receipt_id: "r1",
      delay_ms: 250,
      workflow_id: "wf-1",
      enqueue_options: {
        deduplication_id: "d-1",
        partition_key: "p-1",
        priority: 1,
      },
    });
    const res = StartWfResSchema.parse({
      workflow_id: "wf-1",
    });

    expect(req.receipt_id).toBe("r1");
    expect(res.workflow_id).toBe("wf-1");
  });

  it("rejects random/camel payload keys", () => {
    expect(() => StartWfReqSchema.parse({ receiptId: "r1" })).toThrow();
    expect(() => StartWfReqSchema.parse({ receipt_id: "r1", delayMs: 100 })).toThrow();
    expect(() =>
      StartWfReqSchema.parse({
        receipt_id: "r1",
        enqueue_options: { deduplicationID: "x" },
      }),
    ).toThrow();
    expect(() =>
      StartWfReqSchema.parse({
        receipt_id: "r1",
        enqueue_options: { queuePartitionKey: "x" },
      }),
    ).toThrow();
  });

  it("keeps endpoint response shapes strict", () => {
    expect(() =>
      StepsResSchema.parse({
        workflow_id: "wf-1",
        status: "SUCCESS",
        steps: [],
      }),
    ).not.toThrow();

    expect(() =>
      TimelineResSchema.parse({
        workflow_id: "wf-1",
        status: "SUCCESS",
        nodes: [],
        edges: [],
      }),
    ).not.toThrow();

    expect(() =>
      ReceiptsResSchema.parse({
        cites: [],
        excerpts: [],
        checks: [],
      }),
    ).not.toThrow();
  });
});
