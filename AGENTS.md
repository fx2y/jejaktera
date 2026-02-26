# Jejaktera AGENTS (authoritative)
Only git-tracked repo-root policy/workflow file. Keep root-rule sprawl at 0. Deep detail lives in `.codex/rules/*`; local/private overrides go in `AGENTS.local.md` (gitignored).

## Non-Negotiables
1. Runner: `mise run <task>` only; no Make/Nx/Turbo/npm-script orchestration.
2. Secrets: env-sensitive commands run via `fnox exec -- ...`; no plaintext `.env` flow in scripts.
3. Runtime pins: Node `24` + pnpm `10.30.2`; keep aligned with `.mise.toml` and `package.json`.
4. Infra pins: Postgres `18.2` image + pgvector `0.8.1` + pg_textsearch `0.5.1`; Seaweed `server -s3` with explicit auth.
5. DBOS: TS v4; system truth in `dbos.*`; `runAdminServer=false`; step IO must avoid retry storms.
6. Dev ports are reserved contract: pg `55432`, weed-s3 `18333`, api `18081`, ui `13000`.
7. Verify by rings: R0 fast/no-docker, R1 docker-int serialized, R2 chaos+perf.

## Entrypoints
1. Bootstrap: `mise run bootstrap` (toolchain -> secrets -> infra -> db -> smoke).
2. R0: `mise run verify` (`fmt` `lint` `type` `test:unit` `api:contract`).
3. R1: `mise run ci` (`verify` then ordered `test:int` -> `dbos:tables:check` -> `receipts:golden`).
4. R2: `mise run nightly` (`test:chaos` + `perf:budgets` + `fixtures:refresh`).
5. Escape hatch: `mise run x -- '<cmd>'` executes with `fnox exec`.

## Living-Spec Loop (mandatory)
1. Any bug/regression/incident must add either:
   a) a stronger automated test in the lowest viable ring, or
   b) a new invariant in this file or imported rules, preferably both.
2. Any behavior-changing PR that updates prod code without test delta must include explicit rationale in policy delta.
3. CI policy: if a new pattern/failure mode appears, capture it as invariant/test before merge.

## Imports (load topic rules on demand)
@.codex/rules/00-global.md
@.codex/rules/10-api-dbos.md
@.codex/rules/20-ui.md
@.codex/rules/30-data-infra.md
@.codex/rules/40-tests-rings.md
@.codex/rules/50-debug-playbooks.md
