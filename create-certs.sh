#!/bin/bash
set -euo pipefail

# Run from the repo root.
# Creates an ACM certificate covering the SPA domains and storage_domain.
# Writes the ARN to ../state-and-config/state/cert-arns.json

CONFIG="../state-and-config/config/config.json"
CERT_ARNS="../state-and-config/state/cert-arns.json"
mkdir -p "$(dirname "$CERT_ARNS")"

if [ ! -f "$CONFIG" ]; then
  echo "Error: $CONFIG not found." >&2
  exit 1
fi

STORAGE_DOMAIN=$(jq -r '.storage_domain // empty' "$CONFIG")
if [ -z "$STORAGE_DOMAIN" ] || [ "$STORAGE_DOMAIN" = "null" ]; then
  echo "Error: storage_domain required in $CONFIG" >&2
  exit 1
fi

mapfile -t ALL < <(jq -r --arg s "$STORAGE_DOMAIN" '[.domains[], $s] | unique | .[]' "$CONFIG")
if [ ${#ALL[@]} -eq 0 ] || [ -z "${ALL[0]}" ] || [ "${ALL[0]}" = "null" ]; then
  echo "Error: At least one domain required" >&2
  exit 1
fi

PRIMARY="${ALL[0]}"
SANS=""
if [ ${#ALL[@]} -gt 1 ]; then
  SANS="${ALL[*]:1}"
fi

echo "Requesting certificate for primary: $PRIMARY"
if [ -n "$SANS" ]; then
  echo "Subject alternative names: $SANS"
  # shellcheck disable=SC2086
  CERT_ARN=$(aws acm request-certificate \
    --domain-name "$PRIMARY" \
    --subject-alternative-names $SANS \
    --validation-method DNS \
    --region us-east-1 \
    --query CertificateArn \
    --output text)
else
  CERT_ARN=$(aws acm request-certificate \
    --domain-name "$PRIMARY" \
    --validation-method DNS \
    --region us-east-1 \
    --query CertificateArn \
    --output text)
fi

echo "{\"all_domains\": \"$CERT_ARN\"}" > "$CERT_ARNS"
echo "Wrote $CERT_ARNS"
echo "ARN: $CERT_ARN"
