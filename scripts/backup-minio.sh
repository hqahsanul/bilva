#!/usr/bin/env bash
# Copy every object in the MinIO bucket to backups/minio/latest
# and a dated snapshot under backups/minio/.
# Usage: bilwa backup minio
set -euo pipefail

ROOT="$(CDPATH= cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

dotenv_get() {
  local key="$1" file="$ROOT/.env" line val
  [ -f "$file" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line#"${line%%[![:space:]]*}"}"
    case "$line" in
      ""|\#*) continue ;;
    esac
    case "$line" in
      "$key"=*)
        val="${line#*=}"
        val="${val%\"}"
        val="${val#\"}"
        val="${val%\'}"
        val="${val#\'}"
        printf '%s' "$val"
        return 0
        ;;
    esac
  done < "$file"
}

USER_NAME="$(dotenv_get MINIO_ROOT_USER)"
[ -n "$USER_NAME" ] || USER_NAME="$(dotenv_get S3_ACCESS_KEY_ID)"
[ -n "$USER_NAME" ] || USER_NAME="bilwa"
PASS="$(dotenv_get MINIO_ROOT_PASSWORD)"
[ -n "$PASS" ] || PASS="$(dotenv_get S3_SECRET_ACCESS_KEY)"
[ -n "$PASS" ] || PASS="bilwa_minio_change_me"
BUCKET="$(dotenv_get S3_BUCKET)"
[ -n "$BUCKET" ] || BUCKET="bilwa"

CONTAINER="bilwa-minio"
STAMP="$(date +%Y-%m-%d-%H%M%S)"
SNAPSHOT="$ROOT/backups/minio/$STAMP"
LATEST="$ROOT/backups/minio/latest"

command -v docker >/dev/null 2>&1 || {
  echo "Docker is not installed or not on PATH." >&2
  exit 1
}

running="$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || true)"
if [ "$running" != "true" ]; then
  echo "Starting MinIO..."
  COMPOSE_MENU=0 docker compose up --detach minio
  deadline=$((SECONDS + 120))
  health=""
  while [ "$SECONDS" -lt "$deadline" ]; do
    health="$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null || true)"
    [ "$health" = "healthy" ] && break
    sleep 2
  done
  [ "$health" = "healthy" ] || {
    echo "MinIO did not become healthy in time." >&2
    exit 1
  }
fi

echo "Backing up bucket '$BUCKET'..."
docker exec -e BILVA_MINIO_USER="$USER_NAME" -e BILVA_MINIO_PASS="$PASS" "$CONTAINER" \
  sh -c 'mc alias set local http://127.0.0.1:9000 "$BILVA_MINIO_USER" "$BILVA_MINIO_PASS" >/dev/null'
docker exec "$CONTAINER" sh -c "rm -rf /tmp/bilva-minio-backup && mkdir -p /tmp/bilva-minio-backup"
docker exec -e "BILVA_MINIO_BUCKET=$BUCKET" "$CONTAINER" \
  sh -c 'mc mirror --overwrite "local/$BILVA_MINIO_BUCKET" /tmp/bilva-minio-backup'

mkdir -p "$SNAPSHOT"
docker cp "$CONTAINER:/tmp/bilva-minio-backup/." "$SNAPSHOT"

rm -rf "$LATEST"
mkdir -p "$LATEST"
cp -a "$SNAPSHOT/." "$LATEST/"

count=0
bytes=0
objects=""
while IFS= read -r -d '' file; do
  rel="${file#"$LATEST"/}"
  rel="${rel//\\/\\\\}"
  rel="${rel//\"/\\\"}"
  size="$(wc -c < "$file" | tr -d '[:space:]')"
  bytes=$((bytes + size))
  if [ "$count" -gt 0 ]; then
    objects="$objects,"
  fi
  objects="$objects
    \"$rel\""
  count=$((count + 1))
done < <(find "$LATEST" -type f -print0)

created="$(date -Iseconds 2>/dev/null || date -u +%Y-%m-%dT%H:%M:%SZ)"
manifest="{
  \"createdAt\": \"$created\",
  \"bucket\": \"$BUCKET\",
  \"objects\": [$objects
  ],
  \"bytes\": $bytes
}"
printf '%s\n' "$manifest" > "$LATEST/backup-manifest.json"
cp -a "$LATEST/backup-manifest.json" "$SNAPSHOT/backup-manifest.json"

echo "Saved $count object(s) to:"
echo "  $LATEST"
echo "  $SNAPSHOT"
echo "Restore with: bilwa restore minio"
