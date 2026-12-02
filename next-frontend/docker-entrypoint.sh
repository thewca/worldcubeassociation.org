#!/bin/sh

vault login -method=aws role="$TASK_ROLE" region=us-west-2

AUTH_SECRET=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/AUTH_SECRET | jq -r '.value')
OIDC_CLIENT_ID=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/OIDC_CLIENT_ID | jq -r '.value')
OIDC_CLIENT_SECRET=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/OIDC_CLIENT_SECRET | jq -r '.value')
PAYLOAD_SECRET=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/PAYLOAD_SECRET | jq -r '.value')
PREVIEW_SECRET=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/PREVIEW_SECRET | jq -r '.value')
NEW_RELIC_LICENSE_KEY=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/NEW_RELIC_LICENSE_KEY | jq -r '.value')
WEBLATE_TOKEN=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/WEBLATE_TOKEN | jq -r '.value')
PAYLOAD_MANIFEST_PASSWORD=$(vault read -field=data -format=json kv/data/"$VAULT_APPLICATION"/PAYLOAD_MANIFEST_PASSWORD | jq -r '.value')

export AUTH_SECRET
export OIDC_CLIENT_ID
export OIDC_CLIENT_SECRET
export PAYLOAD_SECRET
export PREVIEW_SECRET
export NEW_RELIC_LICENSE_KEY
export WEBLATE_TOKEN
export PAYLOAD_MANIFEST_PASSWORD

# Rolling deploys keep old-build tasks serving for a few minutes, so wait until they are gone
#   before deleting their cache entries. Runs in the background so it never delays startup.
#   NODE_OPTIONS is cleared so the one-off script does not report to New Relic as an app instance.
STALE_CACHE_PURGE_DELAY_SECONDS=900
if [ -n "$REDIS_URL" ]; then
  (sleep "$STALE_CACHE_PURGE_DELAY_SECONDS" && NODE_OPTIONS= node purge-stale-cache.mjs) &
fi

exec node server.js
