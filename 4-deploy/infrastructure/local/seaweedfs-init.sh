#!/bin/sh
# Idempotent: creates the evidence bucket if missing. Privacy is enforced by the S3
# gateway config (no anonymous identity), see seaweedfs-start.sh.
set -eu
master="seaweedfs:9333"
if echo "s3.bucket.list" | weed shell -master="$master" 2>/dev/null | grep -qw "$EVIDENCE_BUCKET"; then
  echo "evidence bucket '$EVIDENCE_BUCKET' already exists (private)"
else
  echo "s3.bucket.create -name $EVIDENCE_BUCKET" | weed shell -master="$master"
  echo "evidence bucket '$EVIDENCE_BUCKET' created (private)"
fi
