#!/bin/bash
set -euo pipefail

# Replaces the staging CMS content with the public production dump. The staging DocumentDB is only
#   reachable from inside the VPC with the Next.js task role, so the restore runs in a staging task via ECS Exec.
#   Needs the AWS CLI with credentials for the WCA account and the Session Manager plugin.

REGION="us-west-2"
CLUSTER="wca-on-rails"
SERVICE="wca-on-rails-staging-nextjs"
CONTAINER="nextjs-staging"
DUMP_URL="https://www.worldcubeassociation.org/export/payload/wca-payload-database-dump"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v session-manager-plugin >/dev/null; then
  echo "Error: the AWS Session Manager plugin is required for ECS Exec."
  echo "See https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html"
  exit 1
fi

TASK=$(aws ecs list-tasks --region "$REGION" --cluster "$CLUSTER" --service-name "$SERVICE" \
  --desired-status RUNNING --query 'taskArns[0]' --output text)

if [ "$TASK" = "None" ]; then
  echo "Error: no running task found for $SERVICE."
  exit 1
fi

echo "This replaces all staging CMS content (except users, accounts, sessions and verifications)"
echo "with the public production dump and clears the staging Next.js cache."
read -r -p "Continue? [y/N] " answer
if [ "$answer" != "y" ]; then
  exit 1
fi

RESTORE_SCRIPT=$(base64 < "$SCRIPT_DIR/restore-staging-dump.mjs" | tr -d '\n')
WORK_DIR="/tmp/payload-dump"

REMOTE_COMMAND="set -e; rm -rf $WORK_DIR; mkdir $WORK_DIR; cd $WORK_DIR; \
echo $RESTORE_SCRIPT | base64 -d > restore.mjs; \
wget -q $DUMP_URL -O dump.zip; unzip -q dump.zip; \
NODE_OPTIONS= node restore.mjs dump; \
cd /; rm -rf $WORK_DIR"

aws ecs execute-command --region "$REGION" --cluster "$CLUSTER" --task "$TASK" \
  --container "$CONTAINER" --interactive --command "sh -c '$REMOTE_COMMAND'"
