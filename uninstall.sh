#!/usr/bin/env bash
# Remove "Hide Top Bar (On Super)" from the current user's GNOME Shell.
set -euo pipefail

UUID="hide-top-bar-local@local"
EXT_ROOT="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"
EXT_DIR="$EXT_ROOT/$UUID"

if command -v gnome-extensions >/dev/null 2>&1; then
    gnome-extensions disable "$UUID" 2>/dev/null || true
fi

rm -rf "$EXT_DIR"
echo "Removed: $EXT_DIR"
echo "Log out and back in (or, on X11, press Alt+F2, type 'r', press Enter) to finish unloading."
