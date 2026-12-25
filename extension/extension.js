'use strict';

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
    }

    enable() {
        const layoutManager = Main.layoutManager;
        const panelBox = layoutManager.panelBox;

        this._panelBox = panelBox;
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
            if (!this._isOverviewVisible())
                this._hidePanel();
        });

        this._sync();
    }

    disable() {
        if (!this._enabled)
            return;
        this._enabled = false;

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
    }
}

function init() {
    return new HideTopBarExtension();
}
