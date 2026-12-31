-- Step 03, D1 migration 0002: audit for machine-client admin actions.
--
-- One row per successful admin action on a machine client. It is written in the
-- same D1 batch as the change, so the change and its audit row commit together or
-- not at all. A failed audit write rejects the action. Rows are append-only.
-- Never stores client secrets, token values or other credentials: detail holds only
-- non-secret fields. This table is separate from the Neon audit_log used by AP tools.

CREATE TABLE machine_client_audit (
  audit_id      TEXT PRIMARY KEY NOT NULL,
  org_id        TEXT NOT NULL,
  client_id     TEXT NOT NULL,
  action        TEXT NOT NULL CHECK (action IN ('create', 'update', 'rotate_secret', 'disable', 'delete')),
  actor_user_id TEXT NOT NULL,
  outcome       TEXT NOT NULL CHECK (outcome IN ('ok')),
  occurred_at   INTEGER NOT NULL,
  detail        TEXT
);

--> statement-breakpoint
CREATE INDEX machine_client_audit_org_idx ON machine_client_audit (org_id, occurred_at);

--> statement-breakpoint
CREATE TRIGGER machine_client_audit_no_update BEFORE UPDATE ON machine_client_audit
BEGIN
  SELECT RAISE(ABORT, 'machine_client_audit is append-only');
END;

--> statement-breakpoint
CREATE TRIGGER machine_client_audit_no_delete BEFORE DELETE ON machine_client_audit
BEGIN
  SELECT RAISE(ABORT, 'machine_client_audit is append-only');
END;
