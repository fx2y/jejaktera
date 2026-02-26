# ADR 003: Procedural Provenance & Immutable Data Planes

## Status
Decided (v3)

## Context
Transition from mutable-first ingest to a deterministic, provenance-guarded, immutable substrate. Requires strict separation between application metadata and system (DBOS) operation state while maintaining deep linkages for auditability.

## Decision Stack (Top-Down)

### 1. Split-DB Provenance Guard
- **Decision:** Maintain separate App DB (`jejaktera`) and System DB (`dbos_sys`).
- **Enforcement:** Application-layer guard (`requireProvenance`) verifies existence of a corresponding `dbos.operation_outputs` row BEFORE metadata insertion.
- **Why:** Prevents "orphan" metadata rows. Cross-DB SQL FKs/triggers are avoided to minimize infrastructure complexity and failure modes of cross-db triggers.
- **Reference:** [provenance-guard.ts](./003-procedural-provenance-immutable-data/provenance-guard.ts)

### 2. Immutable Metadata Substrate
- **Decision:** Core tables (`blob_ref`, `derivation`, `artifact`, `receipt_bundle`) are append-only.
- **Enforcement:** `BEFORE UPDATE OR DELETE` triggers in PostgreSQL block all mutations.
- **Why:** Ensures auditability and data integrity. All changes are recorded as new rows (append-only) or separate workflows.
- **Reference:** [immutable-trigger.sql](./003-procedural-provenance-immutable-data/immutable-trigger.sql)

### 3. Content-Addressed Blob Storage (Seaweed S3)
- **Decision:** Blobs are stored in Seaweed S3 with keys derived from content SHA256 (`aa/sha256`).
- **Enforcement:** `putBlob` service performs head-check before upload.
- **Why:** Deduplication-by-default and permanent storage links.

### 4. Frozen Kernel API (v1)
- **Decision:** Public surface is restricted to exactly 5 endpoints.
- **Endpoints:** 
  1. `POST /wf/:type` (async start)
  2. `GET /wf/:id/timeline` (graph)
  3. `GET /wf/:id/steps` (list)
  4. `GET /artifact/:id` (data)
  5. `GET /wf/:id/receipts` (bundles)
- **Constraint:** Strict `snake_case` wire keys. CamelCase keys are rejected at the DTO gate.
- **Enforcement:** `api:contract` gate with OpenAPI snapshot and unit-level endpoint count assertions.

### 5. Hierarchical Task Network (HTN) Procedural Model
- **Decision:** Use HTN to map architectural goals to discrete, verifiable tasks and gates.
- **Why:** Provides a clear "live-only" verification path (No Mock Theater).
- **Reference:** [htn-nodes.json](./003-procedural-provenance-immutable-data/htn-nodes.json)

### 6. Evidence-First Verification (Rings)
- **Decision:** Progress is measured via serial Ring tasks (R0, R1, R2).
- **Constraint:** No "done-by-claim." Every task must produce measured evidence (SQL snapshots, exit codes).
- **Reference:** [evidence-model.md](./003-procedural-provenance-immutable-data/evidence-model.md)

## Walkthroughs
- **Workflow Trace:** [workflow-trace.md](./003-procedural-provenance-immutable-data/workflow-trace.md)
- **Reconstruction:** Graph timeline is reconstructed purely from DB truth (`dbos.operation_outputs` + metadata tables) without application logs.

## Consequences
- **Positive:** Guaranteed provenance, high auditability, deterministic replay, robust chaos recovery.
- **Negative:** Slower developer feedback (serial rings), increased write-time overhead (provenance checks).
- **Neutral:** Strict DTO maintenance required for any schema evolution.
