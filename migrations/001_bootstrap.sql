create extension if not exists vector;
create extension if not exists pg_textsearch;

create table if not exists artifact (
  id bigserial primary key,
  receipt_id text not null unique,
  receipts_blob_hash text not null,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'artifact_receipts_nn'
      and conrelid = 'artifact'::regclass
  ) then
    alter table artifact
      add constraint artifact_receipts_nn check (receipts_blob_hash is not null);
  end if;
end
$$;

create table if not exists chunks (
  id bigserial primary key,
  artifact_id bigint not null references artifact(id) on delete cascade,
  content text not null,
  embedding vector(3) not null,
  created_at timestamptz not null default now()
);

create index if not exists chunks_bm25 on chunks using bm25 (content) with (text_config='english');
create index if not exists chunks_hnsw on chunks using hnsw (embedding vector_l2_ops);

create table if not exists workflow_side_effects (
  workflow_id text not null,
  step_name text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (workflow_id, step_name)
);
