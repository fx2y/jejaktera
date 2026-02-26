-- migrations/001_bootstrap.sql (partial)
-- Block update and delete on append-only metadata tables.

CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'immutable table: mutation forbidden (v3)';
END $$ LANGUAGE plpgsql;

-- Applied to: blob_ref, derivation, artifact, receipt_bundle
CREATE TRIGGER blob_ref_immut BEFORE UPDATE OR DELETE ON blob_ref
FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

CREATE TRIGGER derivation_immut BEFORE UPDATE OR DELETE ON derivation
FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

CREATE TRIGGER artifact_immut BEFORE UPDATE OR DELETE ON artifact
FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

CREATE TRIGGER receipt_bundle_immut BEFORE UPDATE OR DELETE ON receipt_bundle
FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
