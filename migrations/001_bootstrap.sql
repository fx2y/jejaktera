create extension if not exists vector;
create extension if not exists pg_textsearch;

create table if not exists blob_ref (
  sha256 text primary key,
  bytes bigint not null check (bytes >= 0),
  mime text not null,
  bucket text not null default 'blobs',
  object_key text not null,
  wf_uuid text not null,
  function_id int not null,
  created_at timestamptz not null default now()
);

create table if not exists doc (
  doc_id bigserial primary key,
  tenant_id text not null,
  source_sha256 text not null references blob_ref(sha256),
  filename text not null,
  wf_uuid text not null,
  function_id int not null,
  ingested_at timestamptz not null default now()
);

create table if not exists derivation (
  id bigserial primary key,
  transform text not null,
  params_sha text not null,
  in_sha256 text[] not null default '{}',
  out_sha256 text[] not null default '{}',
  wf_uuid text not null,
  function_id int not null,
  created_at timestamptz not null default now()
);

create table if not exists receipt_bundle (
  id bigserial primary key,
  kind text not null,
  blob_sha256 text not null references blob_ref(sha256),
  wf_uuid text not null,
  function_id int not null,
  created_at timestamptz not null default now()
);

do $$
begin
  if exists (select 1 from pg_tables where tablename = 'artifact') then
    if not exists (select 1 from pg_attribute where attrelid = 'artifact'::regclass and attname = 'root_sha256') then
      if exists (select 1 from pg_tables where tablename = 'artifact_legacy') then
        if exists (select 1 from artifact_legacy limit 1) then
          raise exception 'artifact migration blocked: artifact and artifact_legacy both exist with data';
        end if;
        drop table artifact_legacy;
      end if;
      alter table artifact rename to artifact_legacy;
    end if;
  end if;
end
$$;

create table if not exists artifact_legacy (
  id bigserial primary key,
  receipt_id text not null unique,
  receipts_blob_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists artifact (
  id bigserial primary key,
  receipt_id text not null,
  type text not null,
  title text not null,
  root_sha256 text not null references blob_ref(sha256),
  scope text not null check (scope in ('priv','team','org')),
  owner_id text not null,
  wf_uuid text not null,
  function_id int not null,
  doc_id bigint,
  root_deriv_id bigint,
  created_at timestamptz not null default now()
);

alter table artifact add column if not exists receipt_id text;
alter table artifact add column if not exists doc_id bigint;
alter table artifact add column if not exists root_deriv_id bigint;
update artifact
set receipt_id = substring(title from '^Receipt (.+)$')
where receipt_id is null and title like 'Receipt %';
update artifact
set receipt_id = id::text
where receipt_id is null;
alter table artifact alter column receipt_id set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'artifact_wf_fn_unique') then
    alter table artifact add constraint artifact_wf_fn_unique unique (wf_uuid, function_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'receipt_bundle_wf_fn_unique') then
    alter table receipt_bundle add constraint receipt_bundle_wf_fn_unique unique (wf_uuid, function_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'derivation_wf_fn_unique') then
    alter table derivation add constraint derivation_wf_fn_unique unique (wf_uuid, function_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'doc_wf_fn_unique') then
    alter table doc add constraint doc_wf_fn_unique unique (wf_uuid, function_id);
  end if;
end
$$;

create index if not exists deriv_wf_fn_idx on derivation(wf_uuid,function_id);
create index if not exists doc_wf_fn_idx   on doc(wf_uuid,function_id);
create index if not exists art_wf_fn_idx  on artifact(wf_uuid,function_id);
create index if not exists rcpt_wf_fn_idx on receipt_bundle(wf_uuid,function_id);
create unique index if not exists deriv_unique_transform on derivation(transform,params_sha,in_sha256);
create index if not exists doc_tenant_ingested_idx on doc(tenant_id, ingested_at);
create index if not exists artifact_doc_type_created_idx on artifact(doc_id, type, created_at);

create or replace function forbid_mutation() returns trigger as $$
begin
  raise exception 'immutable table';
end $$ language plpgsql;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'blob_ref_immut') then
    create trigger blob_ref_immut before update or delete on blob_ref
    for each row execute function forbid_mutation();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'deriv_immut') then
    create trigger deriv_immut before update or delete on derivation
    for each row execute function forbid_mutation();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'art_immut') then
    create trigger art_immut before update or delete on artifact
    for each row execute function forbid_mutation();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'rcpt_immut') then
    create trigger rcpt_immut before update or delete on receipt_bundle
    for each row execute function forbid_mutation();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'doc_immut') then
    create trigger doc_immut before update or delete on doc
    for each row execute function forbid_mutation();
  end if;
end
$$;

create table if not exists workflow_side_effects (
  workflow_id text not null,
  step_name text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (workflow_id, step_name)
);
