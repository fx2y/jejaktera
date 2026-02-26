# Debug Playbooks (v2, symptom -> probe -> fix -> verify)
1. Port bind fail -> check `18081/13000/55432/18333` listeners -> kill stale PIDs -> rerun `mise run smoke`.
2. Env/secret missing -> probe `fnox` + required vars -> start via `mise run ...` (not raw node/pnpm) -> `/healthz` + UI 200.
3. DB command/tool mismatch -> if host `psql` missing, use container path only -> rerun `mise run db:*`.
4. Migration rerun break -> inspect constraint/index guards -> patch idempotent SQL -> rerun reset+migrate twice.
5. OpenAPI drift fail -> regenerate contract snapshot intentionally -> rerun `mise run api:contract` until stable.
6. Timeline initial 404 after POST -> treat as bounded visibility lag -> poll with timeout -> require terminal status.
7. Chaos false pass/surprise fail -> clear process tree/listeners first -> rerun `mise run test:chaos` -> require DB proofs.
8. Duplicate side effects/reexec suspicion -> query `operation_outputs` duplicates + side-effect ledger counts -> enforce dedupe PK + stable retry key (`workflow_id`) -> re-run integration+chaos.
9. Artifact pane empty on success -> probe `/wf/:id/steps` for artifact id + `/artifact/:id` path -> fix extractor/typing -> verify UI pane + integration.
10. Artifact fetch returns wrong row/receipt after migration -> probe same `id` across `artifact` and `artifact_legacy` + confirm v2-first lookup -> fix read precedence and persist `receipt_id` on v2 writes -> verify with unit precedence test + `/artifact/:id` integration assertion.
11. Mutation of metadata fails with "immutable table" -> verify DB triggers in `migrations/001_bootstrap.sql` -> ensure only append-only operations are used in repos/workflows -> rerun `tests/integration/immutability.int.test.ts`.
12. Large payload in operation_outputs -> probe `dbos.operation_outputs` for size > 1KB -> ensure step returns only `BlobRef` (pointer) not raw buffer -> rerun `tests/integration/payloadDiscipline.int.test.ts`.
13. Missing provenance link (metadata exists but no op_output) -> probe `wf_uuid` and `function_id` in metadata tables vs `dbos.operation_outputs` -> ensure `requireProvenance` guard is called before metadata write -> rerun `scripts/test-chaos.ts` for provenance proof.
