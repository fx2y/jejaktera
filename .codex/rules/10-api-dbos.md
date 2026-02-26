---
paths:
  - apps/api/**
  - scripts/check-api-contract.ts
  - tests/unit/**
  - tests/integration/**
---
# API + DBOS Rules
1. `config/env.ts` is the only env parsing boundary; other modules consume typed `env`.
2. DBOS config invariants: `systemDatabaseUrl` set, `runAdminServer=false`, single launch/shutdown path.
3. Workflow steps touching external systems must be idempotent and deduped (`workflow_id + step_name` semantics).
4. HTTP inside steps uses no-retry client; exactly one outbound attempt per step execution.
5. API contracts: validate req body/query, return explicit 4xx for client errors, reserve 5xx for unexpected faults.
6. Query endpoints must clamp limits (`timeline<=200`, `search<=50` style caps).
7. Route/shape change requires `apps/api/src/contracts/openapi.ts` + `apps/api/openapi.json` sync (`api:contract` gate).
8. DBOS truth checks rely on `dbos.workflow_status` + `dbos.operation_outputs`; do not replace with mocks in integration.
9. Kernel API frozen: only 5 endpoints (`/wf/:type`, `/wf/:id/timeline`, `/wf/:id/steps`, `/artifact/:id`, `/wf/:id/receipts`); snake_case only.
10. Timeline endpoint must reconstruct DAG solely from DBOS system tables (no app-local state).
