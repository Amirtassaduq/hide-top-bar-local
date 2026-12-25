# Hide Top Bar (On Super)

A tiny GNOME Shell extension that hides the top bar on the desktop, shows the **entire normal top bar** while the Activities overview is open (press **Super**), and adds configurable keyboard shortcuts for **Shutdown** and **Reboot**.

Everything in the bar comes back in Overview: Workspaces, Applications, clock/date, calendar & notifications, and all right-side status/tray icons. They remain clickable as usual.

Built for **GNOME Shell 42** (Pop!_OS 22.04, X11).

## What it does

- Desktop open, no Overview: top bar is hidden and maximized windows use the full monitor.
- Press **Super** (Overview): the normal top bar is shown and works exactly as stock.
- Leave Overview: top bar hides again.
- Keyboard shortcuts open GNOME's normal **Shutdown** / **Reboot** confirmation dialog.
- Toggle off: stock GNOME top bar is restored completely.

Only one panel exists in GNOME 42 (on the primary monitor), so hiding it hides the bar everywhere.

## Keyboard shortcuts

Default shortcuts (changeable, see below):

| Action | Default shortcut |
| --- | --- |
| Shutdown / Power Off | `Super + Shift + Delete` |
| Reboot / Restart | `Super + Alt + Delete` |

The shortcuts only open GNOME's confirmation dialog; nothing happens until you confirm there.

### Change the shortcuts

The shortcuts are stored in GSettings and can be changed at any time without a reload:

```bash
EXT="$HOME/.local/share/gnome-shell/extensions/hide-top-bar-local@local"
SCHEMA="org.gnome.shell.extensions.hide-top-bar-local"

# Show current shortcuts
gsettings --schemadir "$EXT/schemas" get "$SCHEMA" shutdown
gsettings --schemadir "$EXT/schemas" get "$SCHEMA" reboot

# Change shutdown to Super+Shift+P
gsettings --schemadir "$EXT/schemas" set "$SCHEMA" shutdown "['<Super><Shift>p']"

# Change reboot to Super+Alt+P
gsettings --schemadir "$EXT/schemas" set "$SCHEMA" reboot "['<Super><Alt>p']"

# Reset to defaults
gsettings --schemadir "$EXT/schemas" reset "$SCHEMA" shutdown
gsettings --schemadir "$EXT/schemas" reset "$SCHEMA" reboot
```

Each shortcut is an array, so you can add more than one or disable it:

```bash
# Two shortcuts for shutdown
gsettings --schemadir "$EXT/schemas" set "$SCHEMA" shutdown "['<Super><Shift>Delete', '<Control><Alt>p']"

# Disable reboot shortcut
gsettings --schemadir "$EXT/schemas" set "$SCHEMA" reboot "[]"
```

Modifier names are `<Super>`, `<Shift>`, `<Alt>`, `<Control>`; key names are GNOME key names such as `Delete`, `p`, `F12`, `End`.

To make custom defaults survive a fresh install, edit
`extension/schemas/org.gnome.shell.extensions.hide-top-bar-local.gschema.xml`
in this repo, then run `./install.sh` again.

## Install

```bash
git clone https://github.com/Amirtassaduq/hide-top-bar-local.git
cd hide-top-bar-local
./install.sh
```

Install needs `gnome-extensions` and `glib-compile-schemas` (usually already installed on GNOME; on Ubuntu/Pop!_OS the packages are `gnome-shell` and `libglib2.0-bin`).

On the first install, log out and back in once (or on X11 press **Alt+F2**, type `r`, press Enter) so GNOME Shell loads the new extension. It is enabled automatically after that.

No `sudo`, no theme edits. The only installed files are in:

```
~/.local/share/gnome-shell/extensions/hide-top-bar-local@local/
```

## Portable recovery after a fresh OS / new computer

Everything needed is in this git repo. From a fresh Ubuntu/Pop!_OS GNOME 42 install:

```bash
sudo apt install git gnome-shell gnome-session-bin libglib2.0-bin
git clone https://github.com/Amirtassaduq/hide-top-bar-local.git
cd hide-top-bar-local
./install.sh
# On X11: Alt+F2, type r, press Enter (or log out and back in)
```

After that the hidden top bar, dock offset, and shutdown/reboot shortcuts are all restored. Keep custom shortcut changes in the schema file (or keep the `gsettings` commands above) so they are backed up with the repo.

## Toggle on/off

Once installed, toggling is instant and needs **no restart or logout**:

```bash
gnome-extensions disable hide-top-bar-local@local   # normal GNOME top bar
gnome-extensions enable  hide-top-bar-local@local   # hidden, appears on Super
```

You can also toggle it from the GNOME Extensions app.

## Check status

```bash
gnome-extensions info hide-top-bar-local@local
```

## Uninstall

```bash
./uninstall.sh
```

Then log out and back in once to unload it completely.

## Copy to another computer

Copy the repo folder (or clone it) and run `./install.sh` there. That is the whole replication step.

## How it works

`extension.js` moves `Main.layoutManager.panelBox` off-screen and hides it while the desktop is showing, and restores it (position + visibility) on `Main.overview`'s `showing`/`hiding` signals. It registers the panel with `affectsStruts: false` so hidden means the work area is the full monitor. While the panel is visible in Overview, side docks (cosmic-dock / dash-to-dock) are offset by the panel height so their icons do not overlap the top bar. Toggling the extension off restores the original chrome/struts, visibility, and dock positions.

Shutdown/reboot shortcuts are registered through GNOME Shell keybindings from the extension's GSettings schema. The callbacks run `gnome-session-quit --power-off` / `--reboot`, which opens GNOME's confirmation dialog before doing anything. `install.sh` compiles the schema into the installed extension directory.

## Troubleshooting

- If the extension state is `INITIALIZED` instead of `ENABLED`, check that user extensions are not disabled:
  `gsettings get org.gnome.shell disable-user-extensions` should be `false`.
- If the extension reports a missing GSettings schema, re-run `./install.sh` so `schemas/gschemas.compiled` is generated.
- Check shell messages:
  `journalctl --user -f -o cat /usr/bin/gnome-shell | grep -iE 'hide-top-bar|JS ERROR'`
- If you use other top-bar extensions (Hide Top Bar, Just Perfection, etc.), disable them while using this one.
