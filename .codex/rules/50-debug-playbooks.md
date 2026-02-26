# Debug Playbooks (v3: symptom -> probe -> fix -> verify)
1. `Port bind fail` -> `lsof -ti :18081,:13000,:55432,:18333` -> kill stale PIDs -> `mise run smoke`.
2. `Env/secret missing` -> run via `mise run x -- 'env | rg DATABASE_URL|DBOS_SYSTEM_DATABASE_URL|SEAWEED_S3_ENDPOINT'` -> start only through `mise run ...` -> `/healthz` + UI 200.
3. `DB command/tool mismatch` -> detect host-psql usage -> route through `mise run db:*` only -> `mise run dbos:tables:check`.
4. `Migration rerun break` -> inspect guard blocks in `migrations/001_bootstrap.sql` -> make DDL idempotent/fail-loud -> run reset+migrate twice.
5. `OpenAPI gate red` -> compare generated spec vs snapshot -> regenerate intentionally only -> `mise run api:contract` + freeze unit tests green.
6. `Timeline 404 right after POST` -> treat as bounded visibility lag -> poll with timeout to terminal state -> confirm `SUCCESS|ERROR` not stuck.
7. `Queue behavior drift` -> diff `dbos-config.yaml` vs `apps/api/src/dbosInit.ts` queue set -> resync both authorities -> rerun integration queue matrix.
8. `Duplicate side effects/reexec` -> query duplicates in `dbos.operation_outputs` + `workflow_side_effects` counts -> enforce stable `workflow_id` + ledger uniqueness -> rerun integration+chaos.
9. `Artifact returns wrong row` -> probe same id in `artifact` and `artifact_legacy` -> enforce v2-first lookup and canonical `receipt_id` -> verify `/artifact/:id` integration.
10. `Metadata orphan/provenance failure` -> audit `wf_uuid,function_id` rows vs `dbos.operation_outputs` in two-phase probe -> route writes through `requireProvenance` -> rerun chaos + db proofs.
11. `operation_outputs payload too large` -> query output lengths -> move payload to S3/blob_ref and return pointer only -> rerun payload discipline test.
12. `Chaos flaky` -> clear listeners/process trees before run -> rerun `mise run test:chaos` twice -> require identical pass signals.
13. `Escape hatch quoting broken` -> verify `.mise.toml` task `x` uses `fnox exec -- bash -lc` -> use `mise run x -- '<cmd>'` -> `mise run x -- 'echo x-ok'`.
14. `Evidence says green but unverifiable` -> inspect latest `evidence/bundle-*/evidence.json` command exits -> rebuild via `mise run evidence:bundle` -> require rings derived from command exit codes + SQL snapshot.
