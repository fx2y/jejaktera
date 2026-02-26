---
paths:
  - .mise.toml
  - tests/**
  - scripts/smoke.sh
  - scripts/test-chaos.ts
  - scripts/perf-budgets.sh
  - scripts/check-receipts-golden.ts
  - scripts/fixtures-refresh.sh
  - scripts/evidence-bundle.sh
---
# Test + Ring Rules (v3)
1. Rings are hard policy: R0=`fast/no-docker`, R1=`serialized docker-int`, R2=`serialized chaos+perf+fixtures`.
2. Time budgets are enforced targets: R0 `<=30s`, R1 `<=3m`, R2 `<=10m`.
3. Gate order is immutable:
   `verify: fmt -> lint -> type -> test:unit -> api:contract`
   `ci: verify -> test:int -> dbos:tables:check -> receipts:golden`
4. Live-only proof rule: durability/contract gates must exercise live API+DB; fixture-only or mock-only claims are insufficient.
5. No skip-pass/warn-pass: missing evidence is hard fail.
6. Async convergence via poll-with-timeout; blind sleeps are anti-pattern.
7. Contract suites must include positive + negative matrices (400/404 semantics, snake_case rejection).
8. Durability proofs require DB evidence: contiguous `function_id`, zero duplicate `function_id`, expected user-step ordering (allowing DBOS system steps explicitly).
9. Exactly-once proof requires `workflow_side_effects` counts by phase-specific step names.
10. Payload discipline proof requires bounded `operation_outputs` payload size (pointer-only expectation).
11. Provenance proof requires metadata rows map to DBOS provenance keys and global orphan count remains zero.
12. Release evidence gates are mandatory: `api:contract`, `receipts:golden`, `evidence:bundle`.
13. Any regression fix closes only with `code + lowest-ring test + invariant text delta`; incidents also require playbook delta.
