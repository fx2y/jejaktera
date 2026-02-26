---
paths:
  - compose.yml
  - infra/**
  - migrations/**
  - scripts/db-*.sh
  - scripts/lib/db-utils.sh
---
# Data + Infra Rules (v2)
1. DB ops use containerized psql only: `docker compose exec -T pg psql` (via scripts/mise/fnox).
2. Host `psql` dependency is forbidden for project workflows.
3. Postgres contract is pinned: custom `18.2` image + `vector` + `pg_textsearch`.
4. Extension/image version shifts require explicit policy + migration/test delta.
5. Migrations are rerunnable/idempotent: guard DDL (`if not exists`, `pg_constraint` checks).
6. Reserved port map is reproducibility contract; resolve collisions by coordinated remap, never local hacks.
7. Seaweed S3 runs with explicit auth config (dev keypair included) for deterministic API behavior.
8. Fast reset strategy: drop/recreate `public` + `dbos` schemas; prefer schema reset over container churn.
9. Side-effect ledger semantics are invariant: uniqueness on `(workflow_id, step_name)` + dedupe insert path.
10. DB driver edge cases are normalized at repo boundary (e.g., BIGINT string -> typed value).
11. Artifact dual-table migration invariant: legacy `artifact` must be renamed before any `artifact_legacy` create path; reruns must avoid table-name collisions.
