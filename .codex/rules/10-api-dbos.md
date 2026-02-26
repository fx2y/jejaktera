---
paths:
  - apps/api/**
  - dbos-config.yaml
  - scripts/check-api-contract.ts
  - tests/unit/**
  - tests/integration/**
---
# API + DBOS Rules (v3)
1. Env boundary is singular (`config/env.ts`); all other files consume typed `env` only.
2. DBOS bootstrap invariant: TS v4, `runAdminServer=false`, one launch/shutdown path, queue definitions parity between `dbosInit.ts` and `dbos-config.yaml`.
3. Async orchestration monopoly: only `DBOS.startWorkflow` / `DBOS.enqueue`; bespoke queue/cron paths forbidden.
4. Kernel v1 surface is frozen to exactly 5 endpoints; no new v1 route.
5. Wire contract authority is shared strict Zod DTO with snake_case keys; route-local ad hoc parsing/casting forbidden.
6. `POST /wf/:type` returns immediately with `{workflow_id}`; never blocks on completion.
7. Unknown workflow parity: `steps|timeline|receipts` must all return 404 for unknown ids.
8. Timeline/steps truth comes from `dbos.workflow_status` + `dbos.operation_outputs`; no app-memory/log truth.
9. Step/timeline order must be deterministic: `order by function_id` (and tie-breakers where needed).
10. Node identity invariant: `${workflow_id}:${function_id}`; edge IDs preserved as backend truth.
11. Step names are explicit/stable and phase-specific; external HTTP in steps is single-attempt.
12. Metadata writes require provenance guard first: committed `operation_outputs` row default; pending `workflow_status` fallback only for explicit matching step.
13. Metadata invariants: non-null `wf_uuid,function_id`, idempotent inserts, conflict-shape mismatch fails loud.
14. Artifact dual-table safety: read precedence=`artifact(v2)->artifact_legacy`; `receipt_id` is canonical identity field.
15. Read-model list routes are bounded + ordered; unbounded scans are forbidden.
16. Contract gate is semantic, not cosmetic: synchronized `openapi.ts` + `openapi.json` + freeze unit tests (paths/methods/status/schema/snake_case).
17. Expansion policy: payload/behavior additions require explicit v2/flag gate plus migration+compat tests.
