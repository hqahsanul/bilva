#!/usr/bin/env bash
# Compatibility wrapper — prefer: bilwa start all
# Forwards to scripts/bilwa (maps start-all → start all).
set -euo pipefail

DIR="$(CDPATH= cd "$(dirname "$0")" && pwd)"
BILVA="$DIR/bilwa"
CMD="${1:-help}"
shift || true

ACTION="$(printf '%s' "$CMD" | tr '[:upper:]' '[:lower:]')"

case "$ACTION" in
  start-all|restart-all|stop-all|build-all)
    verb="${ACTION%-all}"
    exec "$BILVA" "$verb" all "$@"
    ;;
  start-*|restart-*|stop-*|build-*|logs-*)
    verb="${ACTION%%-*}"
    svc="${ACTION#*-}"
    exec "$BILVA" "$verb" "$svc" "$@"
    ;;
  *)
    exec "$BILVA" "$CMD" "$@"
    ;;
esac
