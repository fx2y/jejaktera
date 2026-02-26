---
paths:
  - .mise.toml
  - tests/**
  - scripts/smoke.sh
  - scripts/test-chaos.ts
  - scripts/perf-budgets.sh
  - scripts/check-receipts-golden.ts
  - scripts/fixtures-refresh.sh
---
# Test + Ring Rules (v2)
1. Rings are hard policy: R0 fast/no-docker, R1 serialized docker-int, R2 chaos+perf+fixtures.
2. Ring budgets are targets with enforcement: R0 `<=30s`, R1 `<=3m`, R2 `<=10m`.
3. R1 order is immutable: `verify -> test:int -> dbos:tables:check -> receipts:golden`.
4. Use poll-with-timeout for async convergence; blind sleep is anti-pattern.
5. Startup race invariant: timeline pollers tolerate bounded initial 404 visibility lag.
6. Contract gates must include positive + negative matrix (explicit 4xx/404 semantics).
7. Durability evidence must be DB-backed, not HTTP-only.
8. Required DB proofs for workflow durability:
   `dbos.operation_outputs` contiguous `function_id`, zero duplicate `function_id`, expected user-step ordering.
9. Exactly-once side effects proof uses `workflow_side_effects` counts per phase-specific step name.
10. Chaos harness must clear stale listeners/process trees before run; ghost workers invalidate evidence.
11. `api:contract`, fixture checks, and receipt golden checks are release gates, not documentation extras.
12. Any behavioral fix/regression closes only with lowest-ring test reinforcement plus invariant text update.
