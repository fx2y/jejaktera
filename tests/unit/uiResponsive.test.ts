import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("ui responsive/layout policy", () => {
  it("defines <=720px layout override in App.css", () => {
    const css = readFileSync("apps/ui/src/App.css", "utf8");
    expect(css).toContain("@media (max-width: 720px)");
    expect(css).toContain(".pane-grid");
    expect(css).toContain("grid-template-columns: 1fr");
  });
});
