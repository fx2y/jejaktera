# Global Rules (v2)
Purpose: deterministic systems + compounding quality under live constraints.

## Code Style (opinionated)
1. Architecture: `Pure Core / Effect Shell`. Pure funcs for transforms; effects isolated in routes/repos/workflows.
2. Types first: no untyped boundary crossing. Parse external input once at edge; pass typed objects inward.
3. Contract locality: wire DTOs come only from shared schema package; no duplicate shape defs.
4. State discipline: explicit lifecycle for singletons (`start/stop`), no hidden mutable globals.
5. SQL discipline: parameterized queries only (`$1..$n`), bounded scans, deterministic ordering.
6. Idempotency default: dedupe-able writes use `on conflict` or equivalent ledger semantics.
7. Determinism default: workflow bodies ban nondeterminism/time/randomness; isolate in named steps.
8. Naming: stable snake_case on wire, stable step names, stable IDs (`workflow_id:function_id`).
9. UI/API error semantics: fail loud, explicit 4xx for client faults, 5xx for unexpected faults only.
10. `any` is debt: only temporary interop casts with narrow scope + removal intent.

## Change Discipline
1. Fix causes, not artifacts.
2. Behavior delta requires proof delta (lowest viable ring first).
3. Prefer deletion over dead compatibility layers.
4. Keep diffs surgical: one concern per change-set when feasible.

## Forbidden
1. New orchestration outside `mise`.
2. Env parsing outside approved boundaries.
3. Retries wrapped around already durable/step-managed flows.
4. Undocumented ports/pins/routes appearing ad hoc.
