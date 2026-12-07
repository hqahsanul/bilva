#!/usr/bin/env bash
# Install Bilva CLI onto PATH so you can run: bilwa start all
# Usage: ./scripts/install-bilwa.sh
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd "$(dirname "$0")" && pwd)"
SRC="$SCRIPT_DIR/bilwa"

if [ ! -f "$SRC" ]; then
  echo "bilwa script not found at $SRC" >&2
  exit 1
fi

chmod +x "$SRC"

# Prefer ~/bin (no sudo), then ~/.local/bin, then /usr/local/bin
if [ -d "$HOME/bin" ] || mkdir -p "$HOME/bin" 2>/dev/null; then
  DEST_DIR="$HOME/bin"
elif [ -d "$HOME/.local/bin" ] || mkdir -p "$HOME/.local/bin" 2>/dev/null; then
  DEST_DIR="$HOME/.local/bin"
else
  DEST_DIR="/usr/local/bin"
fi

DEST="$DEST_DIR/bilwa"

if [ -L "$DEST" ] || [ -f "$DEST" ]; then
  rm -f "$DEST"
fi

ln -s "$SRC" "$DEST"
echo "Installed: $DEST -> $SRC"

case ":$PATH:" in
  *":$DEST_DIR:"*) ;;
  *)
    echo
    echo "Add this to your shell profile (~/.bashrc or ~/.zshrc):"
    echo "  export PATH=\"$DEST_DIR:\$PATH\""
    ;;
esac

echo
echo "Try:"
echo "  bilwa help"
echo "  bilwa start all"
echo "  bilwa restart backend"
echo "  bilwa logs crm"
echo
