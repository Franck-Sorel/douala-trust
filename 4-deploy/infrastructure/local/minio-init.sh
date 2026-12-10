#!/bin/sh
# Idempotent: creates the evidence bucket if missing and enforces private access.
set -eu
mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
mc mb --ignore-existing "local/$EVIDENCE_BUCKET"
mc anonymous set none "local/$EVIDENCE_BUCKET"
echo "evidence bucket '$EVIDENCE_BUCKET' ready (private)"
