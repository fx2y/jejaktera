# Ingestion Workflow Trace Walkthrough (v3)

## Process: Ingest Data (`ingestWorkflow.ts`)

1. **Step: `put_blob`**
   - **ID:** `wf_uuid:1`
   - **Action:** Content-addressed upload to Seaweed S3.
   - **Provenance:** SHA256 of payload becomes `blob_ref.sha256`.
   - **Output:** `{ sha256, bytes, mime }`.

2. **Step: `write_derivation`**
   - **ID:** `wf_uuid:2`
   - **Action:** Record the relationship between blobs and metadata.
   - **Provenance:** Requires `dbos.operation_outputs` row for `wf_uuid:2` (guarded).
   - **Constraint:** `unique (wf_uuid, function_id)`.

3. **Step: `create_artifact`**
   - **ID:** `wf_uuid:3`
   - **Action:** Final artifact creation.
   - **Provenance:** Requires `dbos.operation_outputs` row for `wf_uuid:3` (guarded).
   - **Output:** `{ artifact_id }`.

4. **Step: `write_receipt_bundle`**
   - **ID:** `wf_uuid:4`
   - **Action:** Finalize receipts for the artifact.
   - **Provenance:** Requires `dbos.operation_outputs` row for `wf_uuid:4` (guarded).
   - **Constraint:** `receipt_bundle.receipt_id` (canonical identity).

## Verification Logic (Live-Only)

- **SQL Probe:** Contiguity and once-only execution.
  ```sql
  select function_id, function_name from dbos.operation_outputs 
  where workflow_uuid = $1 order by function_id;
  ```
- **Provenance Proof:** Cross-check app-DB metadata against system-DB step-ID.
  ```sql
  select count(*) from artifact 
  where wf_uuid = $1 and function_id in (select function_id from dbos.operation_outputs where workflow_uuid = $1);
  ```
