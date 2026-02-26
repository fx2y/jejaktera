import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dbosQueueNames } from "../../apps/api/src/config/dbosQueues.js";

const dbosYaml = readFileSync("dbos-config.yaml", "utf8");
const dbosInit = readFileSync("apps/api/src/dbosInit.ts", "utf8");

const extractYamlQueueNames = (raw: string): string[] => {
  return raw
    .split("\n")
    .map((line) => line.match(/^\s*-\s+name:\s*("?)([^"\s]+)\1\s*$/)?.[2])
    .filter((name): name is string => Boolean(name));
};

describe("DBOS queue parity", () => {
  it("keeps queue names in dbos-config.yaml and runtime config equivalent", () => {
    const yamlQueueNames = extractYamlQueueNames(dbosYaml).sort();
    const runtimeQueueNames = [...dbosQueueNames].sort();

    expect(yamlQueueNames).toEqual(runtimeQueueNames);
    expect(new Set(runtimeQueueNames).size).toBe(runtimeQueueNames.length);
  });

  it("pins runAdminServer=false in yaml and runtime setup", () => {
    expect(dbosYaml).toContain("runAdminServer: false");
    expect(dbosInit).toContain("runAdminServer: false");
  });
});
