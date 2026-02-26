# ADR 002: Procedural Determinism & Tacit Knowledge Kernel

**Status:** ACCEPTED  
**Context:** Spec-0/C0-C2. Grounded engineering knowledge (HTN, procedures, snippets, decisions, constraints) codified into SQLite (spec-0/*.sqlite) to ensure compounding handoff quality and zero-drift execution.

## 1. Core Mandate: The SQLite Truth
Stop documentation rot. All architectural decisions, task flows, and snippet templates MUST exist in `spec-0/`. If it's not in the DB, it's not an invariant.

## 2. Decision Matrix (L-v-D)
| Decision | Rationale | Impact |
| :--- | :--- | :--- |
| **Custom PG 18.2** | pgvector 0.8.1 + textsearch 0.5.1 | Deterministic ext availability |
| **Fixed Ports** | 55432, 18333, 18081, 13000 | Multi-worker collision avoidance |
| **Docker-only SQL** | `compose exec psql` | No host dependency drift |
| **Idempotent Migrations** | `if not exists` guards | Safe bootstrap re-runs |
| **Frozen Kernel v1** | 5 root endpoints only | Zero scope creep; skills focus |
| **Shared DTO v1** | Strict Zod @jejaktera/shared | API/UI/Test contract sync |

## 3. Procedural Invariants (P-Nodes)
- **P0 (Route Delta):** List `openapi.ts` -> Edit router -> Regen OpenAPI -> `api:contract` gate.
- **P1 (Shared DTO):** Create `shared/src/kernel/v1` -> Export -> Consume -> Delete local casts.
- **P2 (Timeline DAG):** Fetch `operation_outputs` -> Map `wf:fid` -> Edge `i->i+1` -> Badge status -> Deterministic JSON.
- **P3 (Conformance):** Start -> Steps -> Timeline -> Receipts -> Artifact; Assert 200/400 matrix.
- **P4 (UI Poll):** Workflow ID select -> 800ms poll -> Atomic update -> Cleanup on unmount.

## 4. Snippet Templates (S-Nodes)
```ts
// SHTN01: Snake_case Start Endpoint
app.post("/wf/:type", async (req,res)=>{
  const h = await DBOS.startWorkflow(ingestReceiptWorkflow)(req.body.receipt_id, req.body.delay_ms ?? 1000);
  res.json({ workflow_id: h.workflowID });
});

// SHTN04: Canonical Steps Query
// select function_id,function_name,output,error,started_at_epoch_ms,completed_at_epoch_ms,child_workflow_id
// from dbos.operation_outputs where workflow_uuid=$1 order by function_id;
```

## 5. Evidence Ledger (Task Fixes G01-G19)
- **G01-G02:** Timeline status fixes & 404 enforcement.
- **G03-G04:** Real artifact pane & Loud non-2xx failure.
- **G05-G06:** Falsy inspector & UI key variants (`workflow_id|workflow_uuid`).
- **G07-G09:** AST-level step-name guards & Contiguous durability asserts.

## 6. Personas & Tutorials
- **PO:** Prove demo pass in <10m with DB evidence.
- **QA:** Negative API + DB invariant + Chaos pass.
- **FDE:** Command-line recovery (no host `psql`).

## 7. Diagram
See `docs/adr/002-procedural-determinism/mermaid-source.mmd`.
