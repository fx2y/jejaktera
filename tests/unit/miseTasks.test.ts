import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const miseToml = readFileSync(".mise.toml", "utf8");

describe("mise task invariants", () => {
  it("serializes integration task bootstrap chain", () => {
    expect(miseToml).toContain(
      'run = "mise run infra:up && mise run db:init && mise run db:reset && mise run db:migrate && fnox exec -- pnpm -w test:int"',
    );
  });

  it("keeps escape hatch shell-safe for quoted multi-word commands", () => {
    expect(miseToml).toContain("run = \"fnox exec -- bash -lc {{arg(name='cmd')}}\"");
  });

  it("runs verify ring serially to avoid fmt/contract races", () => {
    expect(miseToml).toContain(
      'run = "mise run fmt && mise run lint && mise run type && mise run test:unit && mise run api:contract && echo ring0 complete"',
    );
  });

  it("ensures migration is rerunnable via serial execution", () => {
    expect(miseToml).toContain(
      'run = "fnox exec -- bash scripts/db-migrate.sh && fnox exec -- bash scripts/db-migrate.sh"',
    );
  });
});
