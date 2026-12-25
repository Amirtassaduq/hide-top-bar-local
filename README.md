# Hide Top Bar (On Super)

A tiny GNOME Shell extension that hides the top bar on the desktop and shows the **entire normal top bar** while the Activities overview is open (press **Super**).

Everything in the bar comes back in Overview: Workspaces, Applications, clock/date, calendar & notifications, and all right-side status/tray icons. They remain clickable as usual.

Built for **GNOME Shell 42** (Pop!_OS 22.04, X11).

## What it does

- Desktop open, no Overview: top bar is hidden and maximized windows use the full monitor.
- Press **Super** (Overview): the normal top bar is shown and works exactly as stock.
- Leave Overview: top bar hides again.
- Toggle off: stock GNOME top bar is restored completely.

Only one panel exists in GNOME 42 (on the primary monitor), so hiding it hides the bar everywhere.

## Install

```bash
git clone https://github.com/Amirtassaduq/hide-top-bar-local.git
cd hide-top-bar-local
./install.sh
```

On the first install, log out and back in once (or on X11 press **Alt+F2**, type `r`, press Enter) so GNOME Shell loads the new extension. It is enabled automatically after that.

No `sudo`, no apt packages, no theme edits. The only installed files are in:

```
~/.local/share/gnome-shell/extensions/hide-top-bar-local@local/
```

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

## Troubleshooting

- If the extension state is `INITIALIZED` instead of `ENABLED`, check that user extensions are not disabled:
  `gsettings get org.gnome.shell disable-user-extensions` should be `false`.
- Check shell messages:
  `journalctl --user -f -o cat /usr/bin/gnome-shell | grep -iE 'hide-top-bar|JS ERROR'`
- If you use other top-bar extensions (Hide Top Bar, Just Perfection, etc.), disable them while using this one.
