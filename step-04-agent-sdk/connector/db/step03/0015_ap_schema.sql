-- Step 03, migration 0015: AP tables, org_settings, and the additive audit change.
--
-- Tenant key: every table carries org_id. Row-level security is enabled and FORCED on each
-- table, reading app.tenant_id, which the connector sets per transaction from the verified
-- token. Companies are not mirrored: org_id only. Append-only everywhere except the one
-- evidence_epoch column on purchase_orders (see ap_po_epoch_guard).
-- Synthetic test data only until the real organisation IDs are confirmed.

-- ---------------------------------------------------------------------------
-- Additive audit change (Neon 0011 audit_log). Existing user rows are unchanged.
-- ---------------------------------------------------------------------------
ALTER TABLE audit_log ADD COLUMN actor_type text NOT NULL DEFAULT 'user' CHECK (actor_type IN ('user', 'client'));
ALTER TABLE audit_log ADD COLUMN client_id text;
ALTER TABLE audit_log ADD COLUMN run_id text;
ALTER TABLE audit_log ADD COLUMN response_digest text;
ALTER TABLE audit_log ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE audit_log ADD CONSTRAINT audit_actor_shape CHECK (
  (actor_type = 'user' AND user_id IS NOT NULL) OR
  (actor_type = 'client' AND user_id IS NULL AND client_id IS NOT NULL)
);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
CREATE TABLE suppliers (
  org_id      text NOT NULL,
  supplier_id text NOT NULL,
  name        text NOT NULL,
  city        text,
  PRIMARY KEY (org_id, supplier_id)
);

CREATE TABLE purchase_orders (
  org_id         text NOT NULL,
  po_id          text NOT NULL,
  supplier_id    text NOT NULL,
  po_date        date NOT NULL,
  evidence_epoch bigint NOT NULL DEFAULT 0 CHECK (evidence_epoch >= 0),
  PRIMARY KEY (org_id, po_id),
  FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers (org_id, supplier_id)
);

CREATE TABLE purchase_order_lines (
  org_id      text NOT NULL,
  po_id       text NOT NULL,
  line_no     integer NOT NULL CHECK (line_no > 0),
  item        text NOT NULL,
  ordered_qty numeric NOT NULL CHECK (ordered_qty >= 0),
  unit_price  numeric NOT NULL CHECK (unit_price >= 0),
  PRIMARY KEY (org_id, po_id, line_no),
  FOREIGN KEY (org_id, po_id) REFERENCES purchase_orders (org_id, po_id)
);

CREATE TABLE goods_receipts (
  org_id       text NOT NULL,
  grn_id       text NOT NULL,
  po_id        text NOT NULL,
  receipt_date date NOT NULL,
  PRIMARY KEY (org_id, grn_id),
  FOREIGN KEY (org_id, po_id) REFERENCES purchase_orders (org_id, po_id)
);

CREATE TABLE goods_receipt_lines (
  org_id       text NOT NULL,
  grn_id       text NOT NULL,
  line_no      integer NOT NULL CHECK (line_no > 0),
  item         text NOT NULL,
  qty_received numeric NOT NULL CHECK (qty_received >= 0),
  PRIMARY KEY (org_id, grn_id, line_no),
  FOREIGN KEY (org_id, grn_id) REFERENCES goods_receipts (org_id, grn_id)
);

-- invoice_ref is an internal reference, generated on import. source_invoice_no is the source
-- invoice_no, preserved exactly. supplier_invoice_number stays NULL until a meaning is confirmed.
CREATE TABLE supplier_invoices (
  org_id                 text NOT NULL,
  invoice_ref            text NOT NULL,
  source_invoice_no      text NOT NULL,
  supplier_invoice_number text,
  supplier_id            text NOT NULL,
  po_id                  text NOT NULL,
  invoice_date           date NOT NULL,
  total_amount           numeric NOT NULL CHECK (total_amount >= 0),
  import_seq             bigint GENERATED ALWAYS AS IDENTITY,
  PRIMARY KEY (org_id, invoice_ref),
  UNIQUE (org_id, supplier_id, supplier_invoice_number),
  FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers (org_id, supplier_id),
  FOREIGN KEY (org_id, po_id) REFERENCES purchase_orders (org_id, po_id)
);

CREATE TABLE supplier_invoice_lines (
  org_id      text NOT NULL,
  invoice_ref text NOT NULL,
  line_no     integer NOT NULL CHECK (line_no > 0),
  item        text NOT NULL,
  qty         numeric NOT NULL CHECK (qty >= 0),
  unit_price  numeric NOT NULL CHECK (unit_price >= 0),
  PRIMARY KEY (org_id, invoice_ref, line_no),
  FOREIGN KEY (org_id, invoice_ref) REFERENCES supplier_invoices (org_id, invoice_ref)
);

-- Decision 10 candidate pairs. Both invoices stay blocked; the worker labels them in run.md.
CREATE TABLE duplicate_candidates (
  org_id          text NOT NULL,
  candidate_id    text NOT NULL,
  po_id           text NOT NULL,
  invoice_ref_a   text NOT NULL,
  invoice_ref_b   text NOT NULL,
  rule            text NOT NULL CHECK (rule = 'decision10_same_supplier_po_item_aggregate_qty'),
  created_epoch   bigint NOT NULL,
  PRIMARY KEY (org_id, candidate_id),
  UNIQUE (org_id, invoice_ref_a, invoice_ref_b),
  CHECK (invoice_ref_a < invoice_ref_b),
  FOREIGN KEY (org_id, po_id) REFERENCES purchase_orders (org_id, po_id),
  FOREIGN KEY (org_id, invoice_ref_a) REFERENCES supplier_invoices (org_id, invoice_ref),
  FOREIGN KEY (org_id, invoice_ref_b) REFERENCES supplier_invoices (org_id, invoice_ref)
);

-- Credits: the free-text reason is in its own table, which the connector role may write but not read.
CREATE TABLE supplier_credits (
  org_id       text NOT NULL,
  credit_ref   text NOT NULL,
  credit_no    text NOT NULL,
  supplier_id  text NOT NULL,
  credit_value numeric NOT NULL CHECK (credit_value >= 0),
  credit_date  date NOT NULL,
  form_layout  text NOT NULL,
  against_source_invoice_no text NOT NULL,
  invoice_ref  text,
  PRIMARY KEY (org_id, credit_ref),
  FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers (org_id, supplier_id),
  FOREIGN KEY (org_id, invoice_ref) REFERENCES supplier_invoices (org_id, invoice_ref)
);

CREATE TABLE supplier_credit_reasons (
  org_id      text NOT NULL,
  credit_ref  text NOT NULL,
  reason_text text NOT NULL,
  PRIMARY KEY (org_id, credit_ref),
  FOREIGN KEY (org_id, credit_ref) REFERENCES supplier_credits (org_id, credit_ref)
);

CREATE TABLE supplier_credit_events (
  org_id      text NOT NULL,
  event_id    bigint GENERATED ALWAYS AS IDENTITY,
  credit_ref  text NOT NULL,
  event_type  text NOT NULL CHECK (event_type IN ('received', 'linked', 'verified', 'applied')),
  from_status text CHECK (from_status IN ('pending_verification', 'pending_link', 'verified', 'applied')),
  to_status   text NOT NULL CHECK (to_status IN ('pending_verification', 'pending_link', 'verified', 'applied')),
  actor_type  text NOT NULL CHECK (actor_type IN ('import', 'user', 'client')),
  actor_id    text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, event_id),
  FOREIGN KEY (org_id, credit_ref) REFERENCES supplier_credits (org_id, credit_ref)
);

-- Reason corrections. note_text is free text: no grant reaches it from the connector role.
CREATE TABLE goods_receipt_line_reason_events (
  org_id              text NOT NULL,
  event_id            bigint GENERATED ALWAYS AS IDENTITY,
  grn_id              text NOT NULL,
  line_no             integer NOT NULL,
  event_type          text NOT NULL CHECK (event_type IN ('set', 'correct', 'clear')),
  reason_code         text CHECK (reason_code IN ('short', 'damaged', 'wrong_item')),
  supersedes_event_id bigint,
  actor_type          text NOT NULL CHECK (actor_type IN ('import', 'user', 'client')),
  actor_id            text NOT NULL,
  recorded_at         timestamptz NOT NULL DEFAULT now(),
  note_text           text,
  PRIMARY KEY (org_id, event_id),
  CHECK ((event_type = 'clear') = (reason_code IS NULL)),
  FOREIGN KEY (org_id, grn_id, line_no) REFERENCES goods_receipt_lines (org_id, grn_id, line_no),
  FOREIGN KEY (org_id, supersedes_event_id) REFERENCES goods_receipt_line_reason_events (org_id, event_id)
);

CREATE TABLE ap_imports (
  org_id       text NOT NULL,
  import_id    text NOT NULL,
  source_label text NOT NULL,
  imported_at  timestamptz NOT NULL DEFAULT now(),
  invoice_count integer NOT NULL CHECK (invoice_count >= 0),
  PRIMARY KEY (org_id, import_id)
);

-- Explicit company configuration. Currency is never inferred from invoice files.
CREATE TABLE org_settings (
  org_id        text PRIMARY KEY,
  currency_code text NOT NULL CHECK (currency_code ~ '^[A-Z]{3}$'),
  configured_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Append-only triggers. purchase_orders is handled below.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION ap_refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % refused', TG_TABLE_NAME, TG_OP USING ERRCODE = 'insufficient_privilege';
END;
$$;

-- purchase_orders may change in one way only: evidence_epoch increases by exactly one.
CREATE OR REPLACE FUNCTION ap_po_epoch_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'purchase_orders rows are never deleted' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.evidence_epoch = OLD.evidence_epoch + 1
     AND NEW.po_id = OLD.po_id AND NEW.org_id = OLD.org_id
     AND NEW.supplier_id = OLD.supplier_id AND NEW.po_date = OLD.po_date THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'purchase_orders may only advance evidence_epoch by one' USING ERRCODE = 'insufficient_privilege';
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'suppliers', 'purchase_order_lines', 'goods_receipts', 'goods_receipt_lines',
    'supplier_invoices', 'supplier_invoice_lines', 'duplicate_candidates', 'supplier_credits',
    'supplier_credit_reasons', 'supplier_credit_events', 'goods_receipt_line_reason_events',
    'ap_imports', 'org_settings'
  ] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION ap_refuse_change()', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION ap_refuse_change()', t || '_no_truncate', t);
  END LOOP;
END;
$$;

CREATE TRIGGER purchase_orders_epoch_guard BEFORE UPDATE OR DELETE ON purchase_orders
  FOR EACH ROW EXECUTE FUNCTION ap_po_epoch_guard();
CREATE TRIGGER purchase_orders_no_truncate BEFORE TRUNCATE ON purchase_orders
  FOR EACH STATEMENT EXECUTE FUNCTION ap_refuse_change();

-- audit_log is append-only for everyone, including the owner and the admin. The list above does not
-- include it, so its triggers are created here, with the same refusing function.
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION ap_refuse_change();
CREATE TRIGGER audit_log_no_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION ap_refuse_change();

-- ---------------------------------------------------------------------------
-- Row-level security: enabled and FORCED on every tenant table, including audit_log.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'suppliers', 'purchase_orders', 'purchase_order_lines', 'goods_receipts', 'goods_receipt_lines',
    'supplier_invoices', 'supplier_invoice_lines', 'duplicate_candidates', 'supplier_credits',
    'supplier_credit_reasons', 'supplier_credit_events', 'goods_receipt_line_reason_events',
    'ap_imports', 'org_settings', 'audit_log'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (org_id = current_setting(''app.tenant_id'', true)) WITH CHECK (org_id = current_setting(''app.tenant_id'', true))', t);
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- Grants for the connector role. Least privilege: it reads what the four tools return, and
-- writes what the trusted import and the audit writer produce. It cannot read credit reasons
-- or reason-correction notes, and it cannot update anything except evidence_epoch.
-- ---------------------------------------------------------------------------
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO stockroom_app;
GRANT SELECT, INSERT ON suppliers, purchase_order_lines, goods_receipts, goods_receipt_lines,
  supplier_invoices, supplier_invoice_lines, duplicate_candidates, supplier_credits,
  supplier_credit_events, ap_imports, org_settings TO stockroom_app;
GRANT SELECT, INSERT ON purchase_orders TO stockroom_app;
GRANT UPDATE (evidence_epoch) ON purchase_orders TO stockroom_app;
GRANT INSERT ON supplier_credit_reasons TO stockroom_app;
GRANT INSERT ON goods_receipt_line_reason_events TO stockroom_app;
GRANT SELECT (org_id, event_id, grn_id, line_no, event_type, reason_code, supersedes_event_id, actor_type, recorded_at)
  ON goods_receipt_line_reason_events TO stockroom_app;
GRANT INSERT ON audit_log TO stockroom_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO stockroom_app;
