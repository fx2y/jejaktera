# Jejaktera AGENTS (authoritative, v2)
Single git-tracked repo-root policy/workflow file. Keep root sprawl at 0. Deep rules live in `.codex/rules/*`. Local/private overrides only in `AGENTS.local.md` (gitignored).

## Mission
Live-first kernel system, not mock theater. Optimize: determinism, durability proofs, low-flake iteration, incident MTTR, compounding handoff quality.

## Hard Contracts (MUST)
1. Orchestration: only `mise run <task>`.
2. Secrets/env-sensitive execution: only `fnox exec -- ...`.
3. Runtime pins: Node `24`, pnpm `10.30.2`.
4. Infra pins: custom Postgres `18.2` image with `pgvector 0.8.1` + `pg_textsearch 0.5.1`; Seaweed `server -s3` with explicit auth.
5. DBOS: TS v4, `runAdminServer=false`, single launch/shutdown path, truth from `dbos.*` tables.
6. Ports reserved: pg `55432`, weed-s3 `18333`, api `18081`, ui `13000`.
7. Public kernel v1 API is frozen to exactly 5 endpoints: `POST /wf/:type`, `GET /wf/:id/timeline`, `GET /wf/:id/steps`, `GET /artifact/:id`, `GET /wf/:id/receipts`.
8. Contract authority: `@jejaktera/shared` strict Zod DTOs, snake_case wire keys only.
9. Step IO policy: no retry storms; external HTTP in steps is single-attempt.
10. Ring model: R0 fast/no-docker, R1 docker integration serialized, R2 chaos+perf.

## Canonical Entrypoints
1. Bootstrap: `mise run bootstrap` (toolchain -> secrets -> infra -> db -> smoke).
2. R0: `mise run verify` (`fmt` `lint` `type` `test:unit` `api:contract`).
3. R1: `mise run ci` (`verify` -> `test:int` -> `dbos:tables:check` -> `receipts:golden`).
4. R2: `mise run nightly` (`test:chaos` + `perf:budgets` + `fixtures:refresh`).
5. Escape hatch: `mise run x -- '<cmd>'` (`fnox exec` wrapped).

## Compounding Handoff Protocol (mandatory)
1. Any behavior delta ships as triplet: `code + lowest-viable-ring test + policy/invariant delta`.
2. Any incident/regression also ships an operator artifact: playbook update (symptom->probe->fix->verify).
3. No "done-by-claim": if evidence missing, status is not done.
4. Prefer strengthening existing invariants over creating parallel rules.
5. Unknown future features must preserve frozen kernel by default; expansions require explicit versioned contract gate (`v2`/feature flag) plus migration tests.

## Imports (load on demand)
@.codex/rules/00-global.md
@.codex/rules/10-api-dbos.md
@.codex/rules/20-ui.md
@.codex/rules/30-data-infra.md
@.codex/rules/40-tests-rings.md
@.codex/rules/50-debug-playbooks.md
