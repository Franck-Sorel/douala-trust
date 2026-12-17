-- Up Migration

-- Initial Epic 1 schema (2-design/data-model.md). Timestamps are timestamptz (UTC) set by the
-- server; ordering uses version/sequence columns, not wall-clock alone (DEC-time-semantics).

-- Rejects UPDATE/DELETE on append-only tables (DEC-evidence-immutable-append-only,
-- DEC-requirements-first-class): changes must be appended as new rows.
CREATE FUNCTION reject_append_only_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'table % is append-only: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('buyer', 'verifier', 'platform')),
  -- Contact data, not a credential and not unique (DEC-mvp-session-auth).
  phone text NOT NULL CHECK (phone <> ''),
  name text,
  kyc_status text,
  capabilities text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE verifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users (id),
  -- Availability is the only selection filter; no rating/ranking (DEC-verifier-selection).
  availability_status text NOT NULL DEFAULT 'AVAILABLE'
    CHECK (availability_status IN ('AVAILABLE', 'BUSY', 'SNOOZED', 'BANNED')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX verifiers_availability_idx ON verifiers (availability_status);

CREATE TABLE verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES users (id),
  product_description text NOT NULL CHECK (product_description <> ''),
  location text NOT NULL CHECK (location <> ''),
  expected_identity text[] NOT NULL DEFAULT '{}',
  -- Transaction state only; inspection state lives in its own machine (DEC-inspection-state-separation).
  state text NOT NULL DEFAULT 'CREATED'
    CHECK (state IN ('CREATED', 'REQUIREMENTS_SET', 'VERIFIER_OFFERING', 'ASSIGNED',
                     'INSPECTION', 'REVIEW', 'DECISION_RECORDED')),
  -- The requirement set an inspection runs against (ADR-044/128); bumped when a new set is frozen.
  requirement_set_version integer NOT NULL DEFAULT 1 CHECK (requirement_set_version > 0),
  assigned_verifier_id uuid REFERENCES verifiers (id),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX verification_requests_buyer_idx ON verification_requests (buyer_id, created_at);

-- Each row is one immutable version of a requirement: (id, version). A change appends a new
-- version row; the original stays (DEC-requirements-first-class, AC-req-frozen / AC-req-versioned).
CREATE TABLE requirements (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  request_id uuid NOT NULL REFERENCES verification_requests (id),
  -- First requirement-set version this row version belongs to.
  set_version integer NOT NULL DEFAULT 1 CHECK (set_version > 0),
  position integer NOT NULL CHECK (position >= 0),
  description text NOT NULL CHECK (description <> ''),
  expected_result text NOT NULL CHECK (expected_result <> ''),
  test_method text NOT NULL CHECK (test_method <> ''),
  required_evidence text[] NOT NULL
    CHECK (cardinality(required_evidence) > 0
           AND required_evidence <@ ARRAY['photo', 'video', 'observation']::text[]),
  priority text NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
  -- Audit of who/when/why for each version (ADR-045).
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  change_reason text,
  PRIMARY KEY (id, version),
  CHECK (version = 1 OR change_reason IS NOT NULL)
);

CREATE INDEX requirements_request_idx ON requirements (request_id, set_version);

CREATE TRIGGER requirements_append_only
  BEFORE UPDATE OR DELETE ON requirements
  FOR EACH ROW EXECUTE FUNCTION reject_append_only_change();

CREATE TABLE offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES verification_requests (id),
  verifier_id uuid NOT NULL REFERENCES verifiers (id),
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'CLAIMED', 'DECLINED', 'EXPIRED')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Offer window (default 24h) is set by the API when the offer is sent.
  expires_at timestamptz NOT NULL,
  claimed_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK ((status = 'CLAIMED') = (claimed_at IS NOT NULL))
);

-- No two verifiers can both claim the same request (DEC-verifier-selection, required check 1).
CREATE UNIQUE INDEX offers_one_claim_per_request ON offers (request_id) WHERE status = 'CLAIMED';
-- A verifier holds at most one open offer per request (re-offering after expiry stays possible).
CREATE UNIQUE INDEX offers_one_pending_per_verifier ON offers (request_id, verifier_id)
  WHERE status = 'PENDING';
CREATE INDEX offers_verifier_status_idx ON offers (verifier_id, status);

-- Append-only history of past-tense facts (ADR-068/069/101/103/118).
CREATE TABLE history_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type ~ '^[A-Z][A-Z0-9_]*$'),
  aggregate_type text NOT NULL CHECK (aggregate_type <> ''),
  aggregate_id uuid NOT NULL,
  -- Per-aggregate ordering, assigned by the transition framework.
  sequence bigint NOT NULL CHECK (sequence > 0),
  correlation_id uuid,
  actor_id uuid REFERENCES users (id),
  actor_type text NOT NULL CHECK (actor_type IN ('buyer', 'verifier', 'platform', 'system')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (aggregate_type, aggregate_id, sequence)
);

CREATE INDEX history_events_correlation_idx ON history_events (correlation_id);

CREATE TRIGGER history_events_append_only
  BEFORE UPDATE OR DELETE ON history_events
  FOR EACH ROW EXECUTE FUNCTION reject_append_only_change();

-- Down Migration

DROP TABLE history_events;
DROP TABLE offers;
DROP TABLE requirements;
DROP TABLE verification_requests;
DROP TABLE verifiers;
DROP TABLE users;
DROP FUNCTION reject_append_only_change();
