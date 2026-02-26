import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("workflow determinism guard", () => {
  it("ensures no forbidden non-deterministic functions are used in workflow bodies", () => {
    // Forbidden patterns: Date.now(), Math.random(), new Date()
    // We only check files in apps/api/src/workflows/
    const forbidden = ["Date.now", "Math.random", "new Date"];
    const workflowsDir = "apps/api/src/workflows";

    for (const pattern of forbidden) {
      try {
        const output = execSync(
          `grep -rnE "${pattern}" ${workflowsDir} --exclude-dir=node_modules`,
          { encoding: "utf8" },
        );
        if (output.trim()) {
          throw new Error(`Forbidden pattern "${pattern}" found in workflows:
${output}`);
        }
      } catch (e: any) {
        // grep returns 1 if no matches found, which is what we want
        if (e.status === 1) continue;
        throw e;
      }
    }
  });

  it("ensures all DBOS.registerStep calls have explicit names", () => {
    const workflowsDir = "apps/api/src/workflows";
    const files = execSync(`find ${workflowsDir} -name "*.ts"`, { encoding: "utf8" })
      .trim()
      .split("\n");

    for (const file of files) {
      const content = execSync(`cat ${file}`, { encoding: "utf8" });
      if (content.includes("DBOS.registerStep") && !content.includes("name:")) {
        throw new Error(`DBOS.registerStep used without explicit name in ${file}`);
      }
    }
  });
});
