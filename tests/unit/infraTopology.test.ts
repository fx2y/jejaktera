import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const compose = readFileSync("compose.yml", "utf8");

describe("seaweed topology policy", () => {
  it("keeps single server -s3 topology as default", () => {
    expect(compose).toContain("weed:");
    expect(compose).toContain('command: ["server", "-s3", "-s3.config=/etc/seaweedfs/s3.conf"]');
    expect(compose).toContain('- "18333:8333"');
  });

  it("offers non-default split topology behind weed-split profile", () => {
    for (const service of ["weed-master", "weed-volume", "weed-filer", "weed-s3"]) {
      expect(compose).toContain(`${service}:`);
    }
    expect(compose).toContain('profiles: ["weed-split"]');
  });
});
