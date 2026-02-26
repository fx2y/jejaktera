# Jejaktera AGENTS (authoritative, v3)
Single git-tracked repo-root control file. Root sprawl=0. Deep policy in `.codex/rules/*`. Local/private overrides only in `AGENTS.local.md` (gitignored).

## North Star
Live-only kernel system. No mock theater. Optimize deterministic behavior, durable evidence, low-flake iteration, rapid incident recovery, compounding handoff quality.

## Decision Stack (apply top-down)
1. `Monopoly`: orchestration=`mise run`; secret/env execution=`fnox exec -- ...`; no bypass.
2. `Freeze`: kernel v1 public surface is immutable (exact 5 endpoints); no additive v1 drift.
3. `Truth`: system truth is DB-backed (`dbos.*` + app immutable tables), never logs or in-memory claims.
4. `Determinism`: workflows deterministic; side effects in named steps only; retries bounded.
5. `Evidence`: green means measured command+DB proof, never declared status.

## Hard Contracts (MUST)
1. Runtime pins: Node `24`, pnpm `10.30.2`.
2. Infra pins: Postgres `18.2` image + `pgvector 0.8.1` + `pg_textsearch 0.5.1`; Seaweed `server -s3` with explicit auth.
3. Reserved ports: pg `55432`, weed-s3 `18333`, api `18081`, ui `13000`.
4. DBOS: TS v4, `runAdminServer=false`, single launch/shutdown path, async kickoff only via `DBOS.startWorkflow|enqueue`.
5. Queue config parity: `apps/api/src/dbosInit.ts` and `dbos-config.yaml` must define equivalent queue set; drift is failure.
6. Kernel v1 API (exact, frozen):
   `POST /wf/:type`
   `GET /wf/:id/timeline`
   `GET /wf/:id/steps`
   `GET /artifact/:id`
   `GET /wf/:id/receipts`
7. Contract authority: `@jejaktera/shared` strict Zod DTOs; snake_case wire keys only.
8. Step IO policy: external HTTP in steps is single-attempt; no retry storms.
9. Ring model: R0 no-docker fast gate, R1 serialized docker integration, R2 serialized chaos+perf+fixtures.

## Canonical Entrypoints
1. `mise run bootstrap` -> toolchain, secrets, infra, db, smoke.
2. `mise run verify` -> `fmt -> lint -> type -> test:unit -> api:contract` (serial).
3. `mise run ci` -> `verify -> test:int -> dbos:tables:check -> receipts:golden`.
4. `mise run nightly` -> `test:chaos -> perf:budgets -> fixtures:refresh`.
5. Escape hatch: `mise run x -- '<cmd>'` (must wrap `fnox exec -- bash -lc`).

## Compounding Handoff Law (mandatory)
1. Behavior delta ships as triplet: `code + lowest-viable-ring test + policy/invariant delta`.
2. Incident/regression also ships operator artifact: playbook entry (`symptom -> probe -> fix -> verify`).
3. No done-by-claim: missing evidence => not done.
4. Strengthen existing invariant before inventing new rule.
5. Keep one authority per concern; remove redundant mirrors.

## Expansion Law (future unknowns)
1. Default posture=`fail-closed`: preserve frozen v1 + existing invariants.
2. Any expansion requires explicit version gate (`v2`/feature flag), migration path, and compatibility tests.
3. Unknown feature requests must first declare: contract impact, durability impact, operability impact.
4. If impact cannot be proven in R0/R1 evidence, do not merge.

## Imports (load on demand)
@.codex/rules/00-global.md
@.codex/rules/10-api-dbos.md
@.codex/rules/20-ui.md
@.codex/rules/30-data-infra.md
@.codex/rules/40-tests-rings.md
@.codex/rules/50-debug-playbooks.md
