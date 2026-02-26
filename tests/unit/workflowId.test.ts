import { describe, expect, it } from "vitest";
import { extractWorkflowId } from "../../apps/ui/src/adapters/workflowId.js";

describe("workflow id extractor", () => {
  it("accepts workflow_id", () => {
    expect(extractWorkflowId({ workflow_id: "wf-1" })).toBe("wf-1");
  });

  it("accepts workflow_uuid", () => {
    expect(extractWorkflowId({ workflow_uuid: "wf-2" })).toBe("wf-2");
  });

  it("accepts workflowid", () => {
    expect(extractWorkflowId({ workflowid: "wf-3" })).toBe("wf-3");
  });

  it("rejects empty or missing values", () => {
    expect(extractWorkflowId({ workflow_id: "" })).toBeNull();
    expect(extractWorkflowId({})).toBeNull();
  });
});
