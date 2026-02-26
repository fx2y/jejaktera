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
# Test/Ring Rules
1. Ring budgets are hard targets: R0 <=30s, R1 <=3m, R2 <=10m.
2. R1 execution order is serialized by design (`verify` -> `test:int` -> `dbos:tables:check` -> `receipts:golden`); keep it.
3. Integration/chaos harness must clear stale listeners and kill process trees to prevent ghost workers.
4. Long-running assertions use poll-with-timeout, not blind sleeps.
5. Chaos invariant: workflow survives worker kill; side effects remain exactly-once per step.
6. Perf gate (`hyperfine`) fails on budget breach; adjust threshold only with measured evidence.
7. Fixture/receipt gates are quality checks, not optional docs.
8. Durability proof: assert completed `function_id` never re-executed in `dbos.operation_outputs`.
