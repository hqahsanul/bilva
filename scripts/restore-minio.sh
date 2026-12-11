#!/usr/bin/env bash
# Put backups/minio/latest back into the MinIO bucket.
# Usage: bilva restore minio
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
[ -n "$USER_NAME" ] || USER_NAME="bilva"
PASS="$(dotenv_get MINIO_ROOT_PASSWORD)"
[ -n "$PASS" ] || PASS="$(dotenv_get S3_SECRET_ACCESS_KEY)"
[ -n "$PASS" ] || PASS="bilwa_minio_change_me"
BUCKET="$(dotenv_get S3_BUCKET)"
[ -n "$BUCKET" ] || BUCKET="bilva"

BACKUP="$ROOT/backups/minio/latest"
CONTAINER="bilva-minio"

if [ ! -d "$BACKUP" ]; then
  echo "No backup found at $BACKUP. Run a MinIO backup first." >&2
  exit 1
fi

count=0
while IFS= read -r -d '' file; do
  [ "$(basename "$file")" = "backup-manifest.json" ] && continue
  count=$((count + 1))
done < <(find "$BACKUP" -type f -print0)

if [ "$count" -eq 0 ]; then
  echo "Backup folder is empty: $BACKUP" >&2
  exit 1
fi

command -v docker >/dev/null 2>&1 || {
  echo "Docker is not installed or not on PATH." >&2
  exit 1
}

running="$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null || true)"
if [ "$running" != "true" ]; then
  echo "Starting MinIO..."
  COMPOSE_MENU=0 docker compose up --detach minio
  deadline=$((SECONDS + 120))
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

echo "Restoring $count object(s) into bucket '$BUCKET'..."
docker exec -e BILVA_MINIO_USER="$USER_NAME" -e BILVA_MINIO_PASS="$PASS" "$CONTAINER" \
  sh -c 'mc alias set local http://127.0.0.1:9000 "$BILVA_MINIO_USER" "$BILVA_MINIO_PASS" >/dev/null'
docker exec "$CONTAINER" sh -c "rm -rf /tmp/bilva-minio-restore && mkdir -p /tmp/bilva-minio-restore"
docker cp "$BACKUP/." "$CONTAINER:/tmp/bilva-minio-restore"

listing="$(docker exec "$CONTAINER" sh -c 'ls -R /tmp/bilva-minio-restore')"
while IFS= read -r -d '' file; do
  base="$(basename "$file")"
  [ "$base" = "backup-manifest.json" ] && continue
  case "$listing" in
    *"$base"*) ;;
    *)
      echo "MinIO cannot see '$base' inside the container. Restore stopped so the bucket was not changed." >&2
      exit 1
      ;;
  esac
done < <(find "$BACKUP" -type f -print0)

summary="$(docker exec -e "BILVA_MINIO_BUCKET=$BUCKET" "$CONTAINER" \
  sh -c 'mc mirror --quiet --json --overwrite --remove --exclude "backup-manifest.json" /tmp/bilva-minio-restore "local/$BILVA_MINIO_BUCKET"' \
  | tail -n 1)"
case "$summary" in
  *'"status":"success"'*) ;;
  *)
    echo "MinIO restore failed: $summary" >&2
    exit 1
    ;;
esac

remote="$(docker exec -e "BILVA_MINIO_BUCKET=$BUCKET" "$CONTAINER" \
  sh -c 'mc ls --recursive "local/$BILVA_MINIO_BUCKET"' | grep -c . || true)"
if [ "$remote" -lt "$count" ]; then
  echo "Restore finished but bucket '$BUCKET' has $remote object(s); the backup has $count." >&2
  exit 1
fi

transferred="$(printf '%s' "$summary" | sed -n 's/.*"transferred":\([0-9]*\).*/\1/p')"
if [ "${transferred:-0}" -eq 0 ]; then
  echo "Bucket '$BUCKET' already matches the backup ($count objects). Nothing new was copied."
else
  echo "Restored $count object(s) into bucket '$BUCKET' ($transferred bytes copied)."
fi
