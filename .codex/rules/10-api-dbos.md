---
paths:
  - apps/api/**
  - scripts/check-api-contract.ts
  - tests/unit/**
  - tests/integration/**
---
# API + DBOS Rules (v2)
1. Env boundary is singular: parse env only in `config/env.ts`; consume typed `env` elsewhere.
2. Bootstrap invariant: DBOS config sets system DB URL, `runAdminServer=false`, one launch/shutdown path.
3. Public kernel v1 surface is frozen to 5 endpoints only:
   `POST /wf/:type`, `GET /wf/:id/timeline`, `GET /wf/:id/steps`, `GET /artifact/:id`, `GET /wf/:id/receipts`.
4. Wire contract is strict snake_case DTO from shared package; no route-local ad hoc parse/cast.
5. Start endpoint returns immediately with `{workflow_id}`; never block on workflow completion.
6. Status semantics: unknown workflow -> 404 parity across `steps|timeline|receipts`.
7. Timeline truth: derive DAG only from `dbos.workflow_status` + `dbos.operation_outputs`; no app memory/log state.
8. Step truth: order by `function_id`; preserve output/error/timestamps/function_name fidelity.
9. Node identity invariant: `${workflow_id}:${function_id}`; deterministic across calls.
10. Step safety: external-effect steps idempotent by `(workflow_id, step_name)` ledger semantics.
11. HTTP in steps is single-attempt (no retry loops) to prevent retry storms.
12. Determinism invariant: workflow body bans nondeterministic APIs; step names must be explicit/stable.
13. Query bounds mandatory for list/timeline-like routes; reject/clip unbounded input.
14. Any route/shape change requires synchronized `openapi.ts` + `openapi.json` via `api:contract` gate.
15. Kernel expansion policy: no new v1 endpoint; additive behavior must be versioned (`v2`/flag) with migration tests.
16. Provenance Invariant: Every metadata row must pin `wf_uuid` and `function_id`.
17. App-layer Guard: Metadata writes MUST verify provenance via `dbos.operation_outputs` or `dbos.workflow_status` before commit.
18. Orchestration Monopoly: Async kickoff MUST use `DBOS.startWorkflow` or `DBOS.enqueue` exclusively; bespoke queues are forbidden.
