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
});
