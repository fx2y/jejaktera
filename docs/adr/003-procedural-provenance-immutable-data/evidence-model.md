# Evidence-First Progress Model (v3)

## Ring-Based Verification

- **R0 (Fast):** `verify` (fmt, lint, type, unit, api:contract).
  - **Constraint:** Serial execution.
  - **Target:** `<=30s`.
- **R1 (Integration):** `ci` (R0 + test:int + dbos-check + receipts:golden).
  - **Constraint:** Live-only proofs; no mocks.
  - **Target:** `<=3m`.
- **R2 (Nightly):** `nightly` (test:chaos + perf-budgets + fixtures-refresh).
  - **Constraint:** Serialized tasks to prevent resource conflict.
  - **Target:** `<=10m`.

## Done-by-Claim Forbidden (v3)

- **Measurement Required:** All status flags in `evidence/bundle-*/evidence.json` must be derived from actual command exit codes and machine-captured proofs.
- **SQL Snapshots:** Each bundle must include SQL counts of workflows, artifacts, and orphan metadata.
- **API Contract Freeze:** OpenAPI hash must be stable across bundles.

## Playbook Strategy (Symptom -> Probe -> Fix -> Verify)

1. **Symptom:** `Timeline 404 right after POST`.
2. **Probe:** Treat as bounded visibility lag.
3. **Fix:** Poll with timeout to terminal state.
4. **Verify:** Confirm `SUCCESS|ERROR` not stuck.
