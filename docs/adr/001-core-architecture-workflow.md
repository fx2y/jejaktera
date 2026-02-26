# ADR 001: Jejaktera Core Architecture & DX Protocol

## Context & Problem
Establish a deterministic, resilient, and high-velocity development environment for Jejaktera. Avoid "it works on my machine", non-durable API flows, and fragmented tooling.

## Status
**Accepted** (Spec-0 Verified)

## Comprehensive Architecture
```mermaid
graph TD
  M[mise run] --> F[fnox exec]
  F --> DBOS[DBOS TS v4 Workflow Engine]
  DBOS --> PG[(Postgres 18.2 + Vector + BM25)]
  DBOS --> S3[SeaweedFS S3]
  DBOS --> UI[ReactFlow DAG UI :13000]
  
  subgraph Verification Rings
    R0[R0: Fast / No-Docker / Unit]
    R1[R1: Docker / Int / DBOS Check]
    R2[R2: Chaos / Perf / Fixtures]
  end
```

## 1. Tooling & Runtime (Immutable)
*   **Runner**: `mise run <task>` only. NO `npm run`, `make`, `nx`.
*   **Env/Secrets**: `fnox exec -- <cmd>` for ALL env-sensitive ops. Never plaintext `.env` in scripts.
*   **Runtimes**: Node `24` LTS (Pinned) + pnpm `10.30.2`.
*   **Ports**: Reserved contract: PG `55432`, S3 `18333`, API `18081`, UI `13000`.

## 2. Infrastructure & Data Persistence
*   **DB**: Custom Postgres 18.2 (`pgvector v0.8.1`, `pg_textsearch v0.5.1`).
*   **Object Storage**: SeaweedFS `server -s3` (single-node). Explicit auth: `any/any` keypair.
*   **Search Stack**: Hybrid PG-only strategy. No ES/Pinecone.
    *   **Vector**: HNSW/IVF-flat on `pgvector`.
    *   **Full-Text**: BM25 via `pg_textsearch`.
*   **Operations**: Execute DB ops ONLY via `docker compose exec psql`. Host `psql` binary NOT required.
*   **Migrations**: Fully idempotent using `pg_constraint` guards + `IF NOT EXISTS`. Safe for `bootstrap` reruns.

## 3. Workflow Engine (DBOS TS v4)
*   **State Truth**: `dbos.*` tables hold transaction/step history.
*   **Admin Server**: `runAdminServer=false` to eliminate port 3001 collisions.
*   **IO Policy**: `DBOS steps` MUST NOT retry storms. External HTTP calls are single-attempt.
*   **Resiliency**: Handled by DBOS workflow durability. Automatic side-effect deduplication.

## 4. Verification & CI model
*   **Ring Strategy**:
    *   **R0 (Fast)**: `fmt` `lint` `type` `test:unit` `api:contract`. No docker dependencies.
    *   **R1 (Int)**: `infra reset` -> `migrate` -> `test:int` -> `dbos:tables:check`. MUST be serialized.
    *   **R2 (Adv)**: `test:chaos` (kill/resume invariant) -> `perf:budgets` -> `fixtures:refresh`.
*   **Chaos Invariant**: Purge stale listeners + kill process trees before health checks. No zombie workers.

## 5. Kernel API & UI Protocol
*   **Frozen Surface**: Only 5 endpoints exposed: `/wf/:type`, `/wf/:id/timeline`, `/wf/:id/steps`, `/artifact/:id`, `/wf/:id/receipts`.
*   **Snake Case**: ALL JSON payload keys MUST be `snake_case` (e.g., `workflow_id`, `receipt_id`).
*   **UI DAG**: Timeline rendered via `ReactFlow` + `dagre`; node IDs stable as `${wf_id}:${func_id}`.
*   **UI Shell**: Mandatory 3-pane layout (Timeline, Artifacts, Receipts) with 6-tab navigation.

## Examples & Snippets

### Idempotent Bootstrap (Migration)
```sql
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
        CREATE EXTENSION vector;
    END IF;
END $$;
```

### Script Execution Wrapper
```bash
# mise.toml
[tasks.db:reset]
run = "fnox exec -- ./scripts/db-reset.sh"
```

### DBOS Step Pattern
```typescript
@Step()
async fetchExternal(url: string) {
  // Single-attempt HTTP, retries handled by @Workflow logic if needed
  const res = await axios.get(url, { timeout: 5000 }); 
  return res.data;
}
```

## Implications
*   **Deterministic DX**: One command `mise run bootstrap` to full local env.
*   **Resilient API**: Workflows survive crashes/restarts automatically.
*   **Infra Lean**: Single DB for Vector, Text, and Relational data.
*   **CI Stability**: Serialization in R1 prevents DB race conditions.
