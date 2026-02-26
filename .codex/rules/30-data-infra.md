---
paths:
  - compose.yml
  - infra/**
  - migrations/**
  - scripts/db-*.sh
  - scripts/lib/db-utils.sh
---
# Data + Infra Rules (v3)
1. DB operations use containerized `psql` only (`docker compose exec -T pg psql`) via sanctioned scripts/tasks.
2. Runtime+infra pins are hard: postgres `18.2`, `pgvector 0.8.1`, `pg_textsearch 0.5.1`; drift (including apt patch creep) is forbidden.
3. Seaweed S3 runs with explicit auth config; anonymous/default drift forbidden.
4. Reserved port map is reproducibility contract; no local one-off remaps.
5. Migrations are rerunnable/idempotent (`if exists/not exists`, guard checks) and fail-loud on ambiguous state.
6. Artifact migration invariant: rename legacy artifact before creating `artifact_legacy`; if both tables are non-empty, abort for manual reconcile.
7. Immutable substrate: metadata tables are append-only (trigger-enforced no update/delete).
8. Metadata idempotency: uniqueness on `(wf_uuid,function_id)` + insert-on-conflict + conflict-shape verification.
9. Side-effect ledger invariant: uniqueness on `(workflow_id,step_name)` with dedupe-safe insert path.
10. Read normalization at repo boundary (e.g., BIGINT string coercion) to keep DTO typing stable.
11. Fast reset strategy: schema reset (`public` + `dbos`) preferred over container churn.
12. Cross-db provenance/orphan proof is two-phase (app DB + dbos DB); single cross-join assumptions are forbidden.
