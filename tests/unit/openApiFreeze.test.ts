import { describe, expect, it } from "vitest";
import { openApiSpec } from "../../apps/api/src/contracts/openapi.js";

const EXPECTED_PATHS = [
  "/wf/{type}",
  "/wf/{id}/timeline",
  "/wf/{id}/steps",
  "/artifact/{id}",
  "/wf/{id}/receipts",
] as const;

describe("openapi freeze", () => {
  it("keeps exactly 5 kernel v1 paths", () => {
    const actual = Object.keys(openApiSpec.paths).sort();
    expect(actual).toEqual([...EXPECTED_PATHS].sort());
    expect(actual).toHaveLength(5);
  });

  it("keeps method shape per frozen path", () => {
    expect(Object.keys(openApiSpec.paths["/wf/{type}"])).toEqual(["post"]);
    expect(Object.keys(openApiSpec.paths["/wf/{id}/timeline"])).toEqual(["get"]);
    expect(Object.keys(openApiSpec.paths["/wf/{id}/steps"])).toEqual(["get"]);
    expect(Object.keys(openApiSpec.paths["/artifact/{id}"])).toEqual(["get"]);
    expect(Object.keys(openApiSpec.paths["/wf/{id}/receipts"])).toEqual(["get"]);
  });

  it("keeps 400/404 error matrix parity on frozen routes", () => {
    const post = openApiSpec.paths["/wf/{type}"].post.responses;
    expect(post).toHaveProperty("400");
    expect(post).toHaveProperty("404");

    const steps = openApiSpec.paths["/wf/{id}/steps"].get.responses;
    expect(steps).toHaveProperty("404");

    const timeline = openApiSpec.paths["/wf/{id}/timeline"].get.responses;
    expect(timeline).toHaveProperty("404");

    const receipts = openApiSpec.paths["/wf/{id}/receipts"].get.responses;
    expect(receipts).toHaveProperty("404");

    const artifact = openApiSpec.paths["/artifact/{id}"].get.responses;
    expect(artifact).toHaveProperty("400");
    expect(artifact).toHaveProperty("404");
  });

  it("keeps start workflow request snake_case keys", () => {
    const reqSchema = openApiSpec.components.schemas.StartWorkflowRequest;
    const keys = Object.keys(reqSchema.properties).sort();
    expect(keys).toEqual(
      ["delay_ms", "enqueue_options", "queue_name", "receipt_id", "workflow_id"].sort(),
    );

    const enqueue = reqSchema.properties.enqueue_options.properties;
    expect(Object.keys(enqueue).sort()).toEqual(
      ["deduplication_id", "partition_key", "priority"].sort(),
    );
    expect(Object.keys(enqueue)).not.toContain("deduplicationID");
    expect(Object.keys(enqueue)).not.toContain("queuePartitionKey");
  });
});
