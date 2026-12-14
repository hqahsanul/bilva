#!/usr/bin/env bash
# Install Bilva CLI onto PATH so you can run: bilva start all
# Usage: ./scripts/install-bilva.sh
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd "$(dirname "$0")" && pwd)"
SRC="$SCRIPT_DIR/bilva"

if [ ! -f "$SRC" ]; then
  echo "bilva script not found at $SRC" >&2
  exit 1
fi

# Root's ~/bin is not on the default PATH. Install there only for a normal user.
if [ "$(id -u)" -eq 0 ]; then
  DEST_DIR="/usr/local/bin"
elif [ -d "$HOME/bin" ] || mkdir -p "$HOME/bin" 2>/dev/null; then
  DEST_DIR="$HOME/bin"
elif [ -d "$HOME/.local/bin" ] || mkdir -p "$HOME/.local/bin" 2>/dev/null; then
  DEST_DIR="$HOME/.local/bin"
else
  DEST_DIR="/usr/local/bin"
fi

DEST="$DEST_DIR/bilva"

if [ -L "$DEST" ] || [ -f "$DEST" ]; then
  rm -f "$DEST"
fi

# Launcher lives outside the repo so the checkout files stay unchanged.
cat > "$DEST" <<EOF
#!/usr/bin/env bash
exec bash "$SRC" "\$@"
EOF
chmod +x "$DEST"
echo "Installed: $DEST (runs $SRC)"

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
echo "  bilva help"
echo "  bilva start all"
echo "  bilva restart backend"
echo "  bilva logs crm"
echo
