---
paths:
  - compose.yml
  - infra/**
  - migrations/**
  - scripts/db-*.sh
  - scripts/lib/db-utils.sh
---
# Data + Infra Rules
1. Dev DB ops run via `docker compose exec pg psql`; never assume host `psql`.
2. Migrations must be re-runnable; guard constraint/index creation (`if not exists`, `pg_constraint` checks).
3. Extension contract is fixed unless intentionally upgraded: `vector`, `pg_textsearch`.
4. Custom PG image owns extension install; patch/tag changes must be explicit and justified.
5. Port map is part of reproducibility contract; collisions solved by remap + env propagation, not ad-hoc overrides.
6. Seaweed S3 auth config is explicit keypair (`any/any` in dev) to keep S3 API deterministic in tests.
7. Schema reset strategy: drop app `public` + system `dbos`; prefer fast schema reset over container churn.
