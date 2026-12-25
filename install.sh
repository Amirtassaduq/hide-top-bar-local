#!/usr/bin/env bash
# Install "Hide Top Bar (On Super)" into the current user's GNOME Shell.
set -euo pipefail

UUID="hide-top-bar-local@local"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT_ROOT="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"
EXT_DIR="$EXT_ROOT/$UUID"

if ! command -v gnome-extensions >/dev/null 2>&1; then
    echo "error: gnome-extensions command not found (is this a GNOME session?)" >&2
    exit 1
fi
if ! command -v glib-compile-schemas >/dev/null 2>&1; then
    echo "error: glib-compile-schemas not found (install libglib2.0-bin)" >&2
    exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
cp -r "$REPO_DIR/extension" "$TMP_DIR/extension"
glib-compile-schemas "$TMP_DIR/extension/schemas"

mkdir -p "$EXT_ROOT"
rm -rf "$EXT_DIR"
cp -r "$TMP_DIR/extension" "$EXT_DIR"
echo "Installed extension files to: $EXT_DIR"

if gnome-extensions list --user 2>/dev/null | grep -qx "$UUID"; then
    gnome-extensions enable "$UUID"
    echo "Enabled: $UUID"
    echo
    echo "If the extension was already loaded, reload GNOME Shell to load"
    echo "the updated code: on X11 press Alt+F2, type 'r', press Enter;"
    echo "otherwise log out and back in."
else
    # Not scanned by the running shell yet. Add it to enabled-extensions so it
    # starts automatically after the one required logout/login.
    current="$(gsettings get org.gnome.shell enabled-extensions)"
    if [[ "$current" != *"'$UUID'"* ]]; then
        if [[ "$current" == "@as []" || "$current" == "[]" ]]; then
            gsettings set org.gnome.shell enabled-extensions "['$UUID']"
        else
            gsettings set org.gnome.shell enabled-extensions "${current%]}, '$UUID']"
        fi
        echo "Added $UUID to enabled-extensions."
    fi

    if [ "$(gsettings get org.gnome.shell disable-user-extensions)" = "true" ]; then
        echo "warning: user extensions are disabled (org.gnome.shell disable-user-extensions=true)." >&2
        echo "         Run: gsettings set org.gnome.shell disable-user-extensions false" >&2
    fi

    echo
    echo "GNOME Shell has not loaded the new extension yet. Log out and back in"
    echo "(or, on X11, press Alt+F2, type 'r', press Enter). It will then be active."
fi
