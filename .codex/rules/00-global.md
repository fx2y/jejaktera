# Global Rules (v3)
Purpose: maximize deterministic correctness per line changed.

## Style Doctrine (ultra-opinionated)
1. `Pure Core / Effect Shell` always. Compute in pure funcs; effects only in routes/repos/workflows/scripts.
2. Parse/validate external input once at boundary; pass typed objects inward only.
3. One source-of-truth per domain shape; duplicated DTO/schema is forbidden.
4. Explicit lifecycle for stateful singletons (`start/stop`); hidden mutable globals forbidden.
5. SQL discipline: parameterized SQL only, explicit column list, explicit `order by`, explicit bounds.
6. Idempotency-by-default on replayable writes (`on conflict` + conflict-shape checks).
7. Determinism-by-default in workflows; isolate time/random/network into named steps.
8. Naming is contract: stable snake_case wire keys, stable step names, stable IDs `${workflow_id}:${function_id}`.
9. Error model: expected client faults=explicit 4xx; unexpected faults=5xx; no silent fallthrough.
10. `any` is debt; only narrow interop cast with immediate removal path.

## Change Law
1. Fix root cause, not symptom patching.
2. Every behavior change updates proof + invariant text in same changeset.
3. Prefer deletion over dead compat layers and ghost abstractions.
4. Keep diffs single-concern and reversible.

## Forbidden
1. Running project flows outside `mise` / secret-sensitive flows outside `fnox exec`.
2. Mock-only “proofs” for durability/contract claims.
3. Retry wrappers around already durable DBOS-managed flows.
4. Undocumented ports, routes, env contracts, or runtime pins.
