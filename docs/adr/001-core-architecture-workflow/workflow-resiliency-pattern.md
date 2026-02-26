# Workflow Resiliency Pattern (Expert Reference)

## DBOS TS v4 Durable Workflow Architecture

### Pattern: Transactional Side-Effect Deduplication

```typescript
// src/workflows/batch-ingest.ts
@Workflow()
export class IngestWorkflow {
  @Transaction()
  static async persistMetadata(span: WorkflowContext, meta: Metadata) {
    // Durable transactional metadata write
    await span.client.query('INSERT INTO metadata (...) VALUES (...)');
  }

  @Step()
  static async uploadToS3(span: WorkflowContext, body: Buffer, key: string) {
    // Single-attempt S3 upload. 
    // If it fails, @Workflow will retry this @Step automatically.
    // If it succeeds but @Workflow crashes before completion, 
    // DBOS will deduplicate the side-effect on resume.
    const s3 = new S3Client(...);
    await s3.putObject({ Key: key, Body: body });
  }

  @Workflow()
  static async run(span: WorkflowContext, data: IngestData) {
    await this.persistMetadata(span, data.meta);
    await this.uploadToS3(span, data.payload, data.key);
    // Workflow is now durable and crash-resilient
  }
}
```

### Core Invariants
1.  **Durable State**: Every `@Step` and `@Transaction` is recorded in `dbos.workflow_status`.
2.  **Idempotent Execution**: If a workflow is interrupted, it resumes from the last failed `@Step`.
3.  **Atomic Persistence**: `@Transaction` ensures DB consistency alongside workflow state.
4.  **No Admin Dependency**: `runAdminServer=false` to avoid port collisions in shared environments.
