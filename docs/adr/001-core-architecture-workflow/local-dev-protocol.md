# Local Dev Protocol (Expert Reference)

## Deterministic Environment Execution

### 1. Bootstrap
```bash
mise run bootstrap
```
**Outcome**: Installs Toolchain -> Injects Secrets -> Boots PG/S3 Containers -> Migrates DB -> Smoke Tests API/UI.

### 2. Secret Management
Use `fnox exec -- ...` for all ops requiring environment variables.
```bash
# Correct: env injected safely
fnox exec -- pnpm test:int

# Incorrect: plaintext .env leakage or manual injection
pnpm test:int 
```

### 3. Database Manipulation
NEVER use host `psql`. Use containerized psql via `docker compose exec`.
```bash
# Example: manual check via docker
docker compose exec psql -c "SELECT * FROM dbos.workflow_status"
```

### 4. Verification Rings
*   **R0**: Fast local dev. No docker. Use for `fmt`, `lint`, and unit testing.
*   **R1**: Heavyweight CI. Serialized. Use when modifying DB schemas or API logic.
*   **R2**: Nightly/Stress. Use for chaos verification and performance regression.
