#!/bin/sh
# Starts a single-node SeaweedFS (master + volume + filer + S3 gateway).
# The S3 config declares only the signed dev identity: with no "anonymous" identity,
# unsigned requests are denied, so the evidence bucket is never publicly readable.
set -eu
cat > /tmp/s3.json <<EOF
{
  "identities": [
    {
      "name": "douala-dev",
      "credentials": [{ "accessKey": "${S3_ACCESS_KEY}", "secretKey": "${S3_SECRET_KEY}" }],
      "actions": ["Admin", "Read", "Write", "List", "Tagging"]
    }
  ]
}
EOF
exec weed server -dir=/data -s3 -s3.port=8333 -s3.config=/tmp/s3.json
