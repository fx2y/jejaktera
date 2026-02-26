# Debug Playbooks (symptom -> action)
1. Ports busy (`5432/8333/8080/3000` style clashes) -> keep reserved map (`55432/18333/18081/13000`), clear listeners, retry.
2. `psql: command not found` on host -> run DB ops only via `docker compose exec -T pg psql`.
3. Migration rerun fails on existing constraint -> guard with `pg_constraint` check in `DO $$`.
4. `pg_textsearch` build/tag failure -> use pinned `v0.5.1`; rebuild custom PG image.
5. Seaweed S3 auth rejects defaults -> mount `infra/seaweed/s3.conf`, use explicit `accessKey/secretKey`.
6. DBOS admin port conflict -> ensure `runAdminServer=false`.
7. CI flake around db reset/check -> enforce serialized R1 flow; no parallel reset+check.
8. Chaos/test false positives from old workers -> kill process trees (`pkill -P`) + clear port listeners before start.
9. Workflow side effects duplicated -> enforce `workflow_side_effects` PK `(workflow_id, step_name)` + `on conflict do nothing`.
