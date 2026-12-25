'use strict';

const { GLib, Meta, Shell } = imports.gi;
const ExtensionUtils = imports.misc.extensionUtils;
const Main = imports.ui.main;

/*
 * Hide the top bar on the desktop; show it while the Activities overview
 * (Super key) is open.
 *
 * The whole panel is one chrome actor: Main.layoutManager.panelBox.
 * Everything visible in the bar (workspaces + applications buttons from
 * pop-cosmic, clock/date/notifications, right-side status icons) is a child
 * of it, so moving panelBox off-screen hides all of it and showing it again
 * restores the exact current bar.
 */
class HideTopBarExtension {
    constructor() {
        this._panelBox = null;
        this._enabled = false;
        this._overviewShowingId = 0;
        this._overviewHidingId = 0;
        this._monitorsChangedId = 0;
        this._heightChangedId = 0;
        this._offsetDocks = new Map();
        this._settings = null;
        this._keybindingNames = [];
    }

    enable() {
        const layoutManager = Main.layoutManager;
        const panelBox = layoutManager.panelBox;

        this._panelBox = panelBox;
        this._settings = ExtensionUtils.getSettings();
        this._bindShortcut('shutdown', () => this._quitSession('--power-off'));
        this._bindShortcut('reboot', () => this._quitSession('--reboot'));
        this._enabled = true;

        // Re-register the panel as chrome without struts so the top strip is
        // reclaimed by maximized windows while the bar is hidden.
        layoutManager.removeChrome(panelBox);
        layoutManager.addChrome(panelBox, {
            affectsStruts: false,
            trackFullscreen: true,
        });

        this._overviewShowingId = Main.overview.connect('showing',
            () => this._showPanel());
        this._overviewHidingId = Main.overview.connect('hiding',
            () => this._hidePanel());
        this._monitorsChangedId = layoutManager.connect('monitors-changed',
            () => this._sync());
        this._heightChangedId = panelBox.connect('notify::height', () => {
            if (this._isOverviewVisible())
                this._applyDockOffset();
            else
                this._hidePanel();
        });

        this._sync();
    }

    disable() {
        if (!this._enabled)
            return;
        this._enabled = false;

        for (const name of this._keybindingNames)
            Main.wm.removeKeybinding(name);
        this._keybindingNames = [];
        this._settings = null;

        const layoutManager = Main.layoutManager;
        const panelBox = this._panelBox;

        if (this._overviewShowingId)
            Main.overview.disconnect(this._overviewShowingId);
        if (this._overviewHidingId)
            Main.overview.disconnect(this._overviewHidingId);
        if (this._monitorsChangedId)
            layoutManager.disconnect(this._monitorsChangedId);
        if (this._heightChangedId)
            panelBox.disconnect(this._heightChangedId);

        this._overviewShowingId = 0;
        this._overviewHidingId = 0;
        this._monitorsChangedId = 0;
        this._heightChangedId = 0;

        this._clearDockOffset();

        // Restore the stock top bar exactly as GNOME set it up.
        panelBox.translation_y = 0;

        layoutManager.removeChrome(panelBox);
        layoutManager.addChrome(panelBox, {
            affectsStruts: true,
            trackFullscreen: true,
        });
        panelBox.show();

        this._panelBox = null;
    }

    _bindShortcut(name, handler) {
        Main.wm.addKeybinding(
            name,
            this._settings,
            Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.ALL,
            handler
        );
        this._keybindingNames.push(name);
    }

    _quitSession(option) {
        Main.overview.hide();
        try {
            GLib.spawn_command_line_async(`gnome-session-quit ${option}`);
        } catch (e) {
            logError(e, 'hide-top-bar: failed to launch gnome-session-quit');
        }
    }

    _isOverviewVisible() {
        return Main.overview.visible || Main.overview.visibleTarget;
    }

    _sync() {
        if (!this._enabled)
            return;

        if (this._isOverviewVisible())
            this._showPanel();
        else
            this._hidePanel();
    }

    _showPanel() {
        if (!this._enabled || !this._panelBox)
            return;

        this._panelBox.translation_y = 0;
        this._panelBox.show();
        this._applyDockOffset();
    }

    _hidePanel() {
        if (!this._enabled || !this._panelBox)
            return;

        // Keep panelBox allocated (cosmic-workspaces reads its height while
        // laying out the overview), move it off-screen, and hide it so the
        // shell updates the input region (otherwise the hidden bar would
        // still intercept clicks and the shown bar would not be clickable).
        this._panelBox.translation_y = -this._panelBox.height;
        this._panelBox.hide();
        this._clearDockOffset();
    }

    _getSideDocks() {
        return Main.uiGroup.get_children().filter(actor =>
            actor.name === 'dashtodockContainer' &&
            (actor.has_style_class_name('left') ||
             actor.has_style_class_name('right')));
    }

    // cosmic-dock positions a side dock from the monitor work area. Since we
    // remove the panel strut, the dock starts at y = 0 and would overlap the
    // top bar while the overview shows it. Offset the side dock by the panel
    // height only while the panel is visible, leaving the desktop work area
    // alone.
    _applyDockOffset() {
        if (!this._panelBox)
            return;

        const height = Math.max(0, Math.round(this._panelBox.height));
        if (height === 0) {
            this._clearDockOffset();
            return;
        }

        const primaryMonitor = Main.layoutManager.primaryMonitor;
        const docks = this._getSideDocks().filter(dock => {
            const monitor = Main.layoutManager.findMonitorForActor(dock);
            return monitor && primaryMonitor &&
                monitor.index === primaryMonitor.index;
        });

        for (const [dock, state] of Array.from(this._offsetDocks.entries())) {
            if (!docks.includes(dock)) {
                this._restoreDock(dock, state);
                this._offsetDocks.delete(dock);
            }
        }

        for (const dock of docks) {
            let state = this._offsetDocks.get(dock);
            if (!state) {
                let destroyId = 0;
                destroyId = dock.connect('destroy', () => {
                    const current = this._offsetDocks.get(dock);
                    if (current && current.destroyId === destroyId)
                        this._offsetDocks.delete(dock);
                });
                state = {
                    originalTranslationY: dock.translation_y,
                    appliedTranslationY: null,
                    destroyId,
                };
                this._offsetDocks.set(dock, state);
            }

            // If cosmic-dock changed its own translation since we applied the
            // offset (for example the dock moved to another side), adopt the
            // new value instead of clobbering it.
            if (state.appliedTranslationY !== null &&
                Math.abs(dock.translation_y - state.appliedTranslationY) > 0.5) {
                state.originalTranslationY = dock.translation_y;
            }

            state.appliedTranslationY =
                state.originalTranslationY + height;
            dock.translation_y = state.appliedTranslationY;
        }
    }

    _restoreDock(dock, state) {
        if (state.destroyId)
            dock.disconnect(state.destroyId);
        if (state.appliedTranslationY !== null &&
            Math.abs(dock.translation_y - state.appliedTranslationY) <= 0.5) {
            dock.translation_y = state.originalTranslationY;
        }
    }

    _clearDockOffset() {
        for (const [dock, state] of Array.from(this._offsetDocks.entries())) {
            this._restoreDock(dock, state);
            this._offsetDocks.delete(dock);
        }
    }
}

function init() {
    return new HideTopBarExtension();
}
