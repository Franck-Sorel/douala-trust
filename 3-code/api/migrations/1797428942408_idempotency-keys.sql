-- Up Migration

-- Stored results of critical writes, replayed when a client retries with the same
-- Idempotency-Key (DEC-idempotency, ADR-073). A row is written in the same transaction as the
-- command's own writes, so it exists only if the command committed. Bodies are kept 24h: the
-- only place a plaintext session token may persist (DEC-mvp-session-auth, required check 1).
CREATE TABLE idempotency_keys (
  -- Caller scope: route + actor (or anonymous), so keys never collide across callers/endpoints.
  scope text NOT NULL CHECK (scope <> ''),
  key text NOT NULL CHECK (key <> ''),
  -- SHA-256 of the request; the same key with a different request is refused.
  request_fingerprint text NOT NULL,
  -- Null only while the claiming transaction is still running.
  response_status integer CHECK (response_status BETWEEN 200 AND 299),
  response_body jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  PRIMARY KEY (scope, key)
);

CREATE INDEX idempotency_keys_expires_idx ON idempotency_keys (expires_at);

-- Down Migration

DROP TABLE idempotency_keys;
