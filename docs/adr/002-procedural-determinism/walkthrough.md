# Walkthrough: Bootstrapping Tacit Knowledge (Spec-0/C0)

**Goal:** Zero-drift environment initialization.

## S1: Toolchain Pinned (mise)
1. `mise run bootstrap:toolchain`
2. `mise reports tools installed` (Node 24, pnpm 10.30.2, fnox)

## S2: Secrets & Infra (fnox & compose)
1. `mise run bootstrap:secrets` -> fnox init
2. `mise run infra:up` -> pg55432, weed18333 up
3. `curl -fsS http://127.0.0.1:18081/healthz` (fail)

## S3: DB Genesis (idempotent migrations)
1. `mise run db:reset` -> public+dbos clean
2. `mise run db:migrate` -> extensions+tables+indexes
3. `docker compose exec -T pg psql -c "\dx"` (pgvector, textsearch check)

## S4: Kernel Freeze (v1 conformance)
1. `mise run api:build && mise run ui:build`
2. `mise run api:start`
3. `fnox exec -- bash scripts/demo-north-star.sh`
4. `grep "Workflow ID:" /tmp/jejaktera-demo.log`

## S5: Evidence Check (R1 CI)
1. `mise run ci`
2. `verify -> test:int -> dbos:tables:check -> receipts:golden`
3. `receipts/golden` check: ensure timeline status & contiguity.

## Troubleshooting (P-Nodes)
- **Port Bind Fail:** Kill stale PIDs -> `mise run smoke`.
- **Migration Rerun:** Inspect `pg_constraint` guards -> patch idempotent.
- **OpenAPI Drift:** Regen snapshot -> `api:contract` gate.
