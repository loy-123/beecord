// DM Folders v1.1.1 for Beecord
// Organize Direct Messages (DMs) into collapsible, colored, custom-named folders via Drag & Drop.
// Fixes in v1.1.1:
// 1. Exact native Discord font (var(--font-primary), 16px, 500 weight, native colors).
// 2. Full folder reordering: drag folder headers up/down to sort folders in any custom order!
// 3. User status indicators (online, idle, dnd, offline, mobile) rendered on every avatar.
// 4. Stable container architecture: never jumps above Friends, zero disappearing DMs.
// Author: blxstn (2026)

(window.beecord || window.blxstncord).definePlugin({
    id: "dm-folders",
    name: "DM Folders",
    description: "Create and manage folders in your Direct Messages sidebar with drag & drop, custom names, colors, and reordering.",
    author: "blxstn",
    version: "1.1.1",
    enabledByDefault: true,
    webpack: false,

    start(api) {
        let running = true;
        let reconcileTimer = null;
        let slowReconcileTimer = null;
        let mutationObserver = null;
        let observedUl = null;
        let lastTopHeight = 0;
        let lastUlChildCount = 0;
        let unfiledLimit = 50;
        let lastUnfiledTotal = 0;
        let lastUnfiledIds = [];
        let lastRenderSig = "";
        let justDragged = false;
        let cachedChannels = {};
        let cachedFiberOrder = [];
        let cachedStatus = {}; // channelId -> { status, activities, isMobile }
        const storeCleanups = [];

        // ---------- Preset Color Palette ----------
        const PRESET_COLORS = [
            { name: "Bee Gold", hex: "#f0b232" },
            { name: "Blurple", hex: "#5865f2" },
            { name: "Emerald", hex: "#23a559" },
            { name: "Coral Red", hex: "#f23f42" },
            { name: "Fuchsia", hex: "#eb459e" },
            { name: "Cyan Sky", hex: "#00a8fc" },
            { name: "Royal Purple", hex: "#9b59b6" },
            { name: "Sunset Orange", hex: "#e67e22" },
            { name: "Obsidian Dark", hex: "#4e5058" },
            { name: "Pure White", hex: "#f2f3f5" }
        ];

        // ==================== Multi-Layer Redundant Storage ====================
        // Layer 1: Injected disk file from loader (__beecordDiskFolders)
        // Layer 2: Real-time IPC console command (cmd:save-folders -> folders.json on disk)
        // Layer 3: api.settings (Discord config)
        // Layer 4: localStorage ("beecord_dm_folders")
        // Layer 5: IndexedDB ("beecord_dm_folders_db")
        const IDB_NAME = "beecord_dm_folders_db";
        function saveToIDB(data) {
            try {
                const req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = () => req.result.createObjectStore("store");
                req.onsuccess = () => {
                    try {
                        const db = req.result;
                        const tx = db.transaction("store", "readwrite");
                        tx.objectStore("store").put(data, "folders");
                        tx.oncomplete = () => db.close();
                    } catch { }
                };
            } catch { }
        }

        function loadFromIDB(callback) {
            try {
                const req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = () => req.result.createObjectStore("store");
                req.onsuccess = () => {
                    try {
                        const db = req.result;
                        const tx = db.transaction("store", "readonly");
                        const getReq = tx.objectStore("store").get("folders");
                        getReq.onsuccess = () => {
                            db.close();
                            if (getReq.result && Array.isArray(getReq.result) && getReq.result.length > 0) {
                                callback(getReq.result);
                            }
                        };
                    } catch { }
                };
            } catch { }
        }

        function sanitizeFolders(raw) {
            if (!raw || !Array.isArray(raw)) return [];
            return raw.map(f => ({
                id: String(f.id || "dmf_" + Math.random().toString(36).slice(2, 9)),
                name: String(f.name || "Folder"),
                color: String(f.color || "#f0b232"),
                collapsed: !!f.collapsed,
                channelIds: Array.isArray(f.channelIds) ? f.channelIds.map(String) : []
            })).filter(f => f.channelIds.length > 0);
        }

        function loadState() {
            try {
                // 1. Check window.__beecordDiskFolders (injected from loader.js on disk)
                if (window.__beecordDiskFolders && Array.isArray(window.__beecordDiskFolders) && window.__beecordDiskFolders.length > 0) {
                    return { folders: sanitizeFolders(window.__beecordDiskFolders) };
                }
                // 2. Check api.settings
                const settingVal = api.settings.get("folders", null);
                if (settingVal && Array.isArray(settingVal) && settingVal.length > 0) {
                    return { folders: sanitizeFolders(settingVal) };
                }
                // 3. Check localStorage
                try {
                    const lsVal = JSON.parse(localStorage.getItem("beecord_dm_folders") || "null");
                    if (lsVal && Array.isArray(lsVal) && lsVal.length > 0) {
                        return { folders: sanitizeFolders(lsVal) };
                    }
                } catch { }
            } catch (err) {
                api.log("loadState error:", err && err.message ? err.message : String(err));
            }
            return { folders: [] };
        }

        let state = loadState();

        // Async check from IndexedDB fallback if initial sync state was empty
        if (state.folders.length === 0) {
            loadFromIDB(folders => {
                if (state.folders.length === 0 && folders && folders.length > 0) {
                    state.folders = sanitizeFolders(folders);
                    saveState();
                    reconcileFolders();
                }
            });
        }

        function saveState() {
            try {
                state.folders = (state.folders || []).filter(f => f.channelIds && f.channelIds.length > 0);
                const cleanFolders = sanitizeFolders(state.folders);

                // 1. In-memory window cache
                window.__beecordDiskFolders = cleanFolders;

                // 2. api.settings
                api.settings.set("folders", cleanFolders);

                // 3. localStorage
                try { localStorage.setItem("beecord_dm_folders", JSON.stringify(cleanFolders)); } catch { }

                // 4. IndexedDB permanent leveldb storage
                saveToIDB(cleanFolders);

                // 5. Direct disk write via loader
                try { console.log("[beecord] cmd:save-folders:" + JSON.stringify(cleanFolders)); } catch { }
            } catch (e) {
                api.log("Failed to save state:", e && e.message ? e.message : String(e));
            }
            updateDynamicHidingStyles();
        }

        function findFolderOfChannel(channelId) {
            return (state.folders || []).find(f => (f.channelIds || []).includes(String(channelId))) || null;
        }

        function findFolderById(folderId) {
            return (state.folders || []).find(f => f.id === String(folderId)) || null;
        }

        // ---------- SVG Icons ----------
        const ICONS = {
            folder: (color) => `
                <svg viewBox="0 0 24 24" class="bdf-icon-svg" style="fill: ${color}; filter: drop-shadow(0 0 4px ${color}66);">
                    <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/>
                </svg>`,
            chevron: `
                <svg viewBox="0 0 24 24">
                    <path fill="currentColor" d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/>
                </svg>`,
            arrowUp: `
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                    <path d="M12 4l-6 6 1.41 1.41L11 7.83V20h2V7.83l3.59 3.58L18 10z"/>
                </svg>`,
            arrowDown: `
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                    <path d="M12 20l6-6-1.41-1.41L13 16.17V4h-2v12.17l-3.59-3.58L6 14z"/>
                </svg>`,
            settings: `
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/>
                </svg>`,
            trash: `
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M15 4V3H9v1H4v2h1v13c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V6h1V4h-5zm2 15H7V6h10v13zM9 8h2v9H9zm4 0h2v9h-2z"/>
                </svg>`,
            close: `
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M18.4 4L12 10.4L5.6 4L4 5.6L10.4 12L4 18.4L5.6 20L12 13.6L18.4 20L20 18.4L13.6 12L20 5.6L18.4 4Z"/>
                </svg>`,
            pin: `
                <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                    <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/>
                </svg>`,
            mobile: `
                <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                    <path d="M15.5 1h-8C6.12 1 5 2.12 5 3.5v17C5 21.88 6.12 23 7.5 23h8c1.38 0 2.5-1.12 2.5-2.5v-17C18 2.12 16.88 1 15.5 1zm-4 21c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4.5-4H7V4h9v14z"/>
                </svg>`
        };

        // ---------- CSS Styles ----------
        api.addStyle(`
            /* Root Folders Wrapper */
            .bdf-folders-root {
                display: flex;
                flex-direction: column;
                margin: 0;
                padding: 0;
                width: 100%;
                box-sizing: border-box;
            }

            /* Folder Block */
            .bdf-folder-block {
                display: flex;
                flex-direction: column;
                margin-bottom: 2px;
                position: relative;
            }

            /* Folder Header - Native Discord Category Aesthetic */
            .bdf-folder-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                height: 32px;
                padding: 0 8px 0 6px;
                margin: 6px 8px 2px 8px;
                border-radius: 4px;
                cursor: pointer;
                user-select: none;
                transition: background 0.15s ease, color 0.15s ease;
                position: relative;
                box-sizing: border-box;
                background: transparent;
                border: none;
            }
            .bdf-folder-header:hover {
                background: var(--background-modifier-hover, rgba(255, 255, 255, 0.04));
            }
            .bdf-folder-header.bdf-drop-hover {
                background: rgba(88, 101, 242, 0.15) !important;
                border-radius: 4px;
                box-shadow: inset 0 0 0 1px #5865f2;
            }

            .bdf-left {
                display: flex;
                align-items: center;
                gap: 6px;
                min-width: 0;
                flex: 1;
            }
            .bdf-chevron {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 14px;
                height: 14px;
                color: var(--channels-default, #949ba4);
                transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), color 0.15s ease;
                flex-shrink: 0;
            }
            .bdf-chevron svg {
                width: 14px;
                height: 14px;
                fill: currentColor;
            }
            .bdf-folder-header.bdf-collapsed .bdf-chevron {
                transform: rotate(-90deg);
            }
            .bdf-folder-header:hover .bdf-chevron {
                color: var(--interactive-hover, #dbdee1);
            }
            .bdf-icon-wrap {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 16px;
                height: 16px;
                flex-shrink: 0;
            }
            .bdf-icon-svg {
                width: 14px;
                height: 14px;
            }
            .bdf-name {
                font-family: var(--font-primary), "gg sans", "Noto Sans", sans-serif !important;
                font-size: 12px !important;
                font-weight: 700 !important;
                text-transform: uppercase !important;
                letter-spacing: 0.02em !important;
                color: var(--channels-default, #949ba4) !important;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                transition: color 0.15s ease;
            }
            .bdf-folder-header:hover .bdf-name {
                color: var(--interactive-hover, #dbdee1) !important;
            }
            .bdf-badge {
                font-size: 10px;
                font-weight: 700;
                background: var(--background-modifier-active, rgba(255, 255, 255, 0.08));
                color: var(--text-muted, #949ba4);
                padding: 1px 6px;
                border-radius: 8px;
                flex-shrink: 0;
                margin-left: 2px;
            }
            .bdf-unread-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: #f23f42;
                box-shadow: 0 0 6px rgba(242, 63, 66, 0.7);
                flex-shrink: 0;
                margin-left: auto;
                margin-right: 4px;
                animation: bdfPulse 1.8s infinite ease-in-out;
            }
            @keyframes bdfPulse {
                0%, 100% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.25); opacity: 0.75; }
            }

            .bdf-actions {
                display: flex;
                align-items: center;
                gap: 2px;
                opacity: 0;
                transition: opacity 0.15s ease;
                flex-shrink: 0;
            }
            .bdf-folder-header:hover .bdf-actions {
                opacity: 1;
            }
            .bdf-btn-action {
                background: transparent;
                border: none;
                color: var(--channels-default, #949ba4);
                cursor: pointer;
                padding: 3px;
                border-radius: 4px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                transition: color 0.12s ease, background 0.12s ease;
            }
            .bdf-btn-action:hover {
                color: var(--interactive-active, #ffffff);
                background: var(--background-modifier-hover, rgba(255, 255, 255, 0.08));
            }
            .bdf-btn-action:disabled {
                opacity: 0.28;
                cursor: default;
                pointer-events: none;
            }
            .bdf-btn-action.bdf-action-ungroup:hover {
                color: #f23f42;
                background: rgba(242, 63, 66, 0.15);
            }

            /* Folder Items Container with Tree Spine */
            .bdf-folder-items {
                display: flex;
                flex-direction: column;
                position: relative;
                margin: 0;
                padding: 1px 0 2px 10px;
                box-sizing: border-box;
            }
            .bdf-folder-items::before {
                content: "";
                position: absolute;
                left: 17px;
                top: 2px;
                bottom: 8px;
                width: 2px;
                background: color-mix(in srgb, var(--bdf-folder-color, #5865f2) 35%, rgba(255, 255, 255, 0.08));
                border-radius: 1px;
                pointer-events: none;
            }
            .bdf-folder-header.bdf-collapsed + .bdf-folder-items {
                display: none;
            }

            /* Native Discord DM Item Styling */
            .bdf-dm-item {
                display: flex;
                align-items: center;
                height: 44px;
                padding: 0 8px;
                margin: 1px 8px 1px 4px;
                border-radius: 4px;
                cursor: pointer;
                user-select: none;
                position: relative;
                box-sizing: border-box;
                background: transparent;
                transition: background 0.12s ease;
                text-decoration: none;
                color: inherit;
            }
            .bdf-dm-item:hover {
                background: var(--background-modifier-hover, rgba(255, 255, 255, 0.04));
            }
            .bdf-dm-item.bdf-selected {
                background: var(--background-modifier-selected, rgba(255, 255, 255, 0.08)) !important;
            }

            /* Subtle horizontal branch connecting from tree spine */
            .bdf-dm-item::before {
                content: "";
                position: absolute;
                left: -7px;
                top: 21px;
                width: 8px;
                height: 2px;
                background: color-mix(in srgb, var(--bdf-item-color, #5865f2) 35%, rgba(255, 255, 255, 0.08));
                border-radius: 1px;
                pointer-events: none;
            }

            /* Avatar & Status Indicator */
            .bdf-dm-avatar-wrap {
                width: 32px;
                height: 32px;
                position: relative;
                flex-shrink: 0;
                margin-right: 12px;
                margin-left: 2px;
            }
            .bdf-dm-avatar {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                object-fit: cover;
                background: #2b2d31;
                display: block;
            }
            .bdf-dm-status-dot {
                position: absolute;
                right: -2px;
                bottom: -2px;
                width: 10px;
                height: 10px;
                border-radius: 50%;
                border: 2px solid var(--background-base-lower, var(--background-secondary, #0c0c0c));
                box-sizing: content-box;
                display: flex;
                align-items: center;
                justify-content: center;
                pointer-events: none;
            }
            .bdf-status-online { background: #23a55a; }
            .bdf-status-idle { background: #f0b232; }
            .bdf-status-dnd { background: #f23f43; }
            .bdf-status-offline { background: #80848e; }
            .bdf-dm-status-dot.bdf-status-mobile {
                width: 11px;
                height: 13px;
                border-radius: 3px;
                background: var(--background-base-lower, var(--background-secondary, #0c0c0c));
                color: #23a55a;
                border-width: 1.5px;
            }

            .bdf-dnd-minus {
                width: 6px;
                height: 2px;
                background: var(--background-base-lower, var(--background-secondary, #0c0c0c));
                border-radius: 1px;
            }
            .bdf-idle-moon {
                width: 4px;
                height: 4px;
                border-radius: 50%;
                box-shadow: 2px -1px 0 0 var(--background-base-lower, var(--background-secondary, #0c0c0c));
                transform: translate(-1px, 1px);
            }

            .bdf-dm-main {
                display: flex;
                flex-direction: column;
                justify-content: center;
                min-width: 0;
                flex: 1;
                overflow: hidden;
            }
            .bdf-dm-text-wrap {
                display: flex;
                align-items: center;
                min-width: 0;
                width: 100%;
                overflow: hidden;
            }
            .bdf-dm-subtext {
                font-family: var(--font-primary), "gg sans", "Noto Sans", sans-serif;
                font-size: 12px;
                line-height: 15px;
                color: var(--channels-default, #949ba4);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            /* Exact 100% Native Discord Font */
            .bdf-dm-name {
                font-family: var(--font-primary), "gg sans", "Noto Sans", sans-serif !important;
                font-size: 16px !important;
                font-weight: 500 !important;
                line-height: 20px !important;
                letter-spacing: normal !important;
                color: var(--channels-default, #949ba4) !important;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .bdf-dm-item:hover .bdf-dm-name {
                color: var(--interactive-hover, #dbdee1) !important;
            }
            .bdf-dm-item.bdf-selected .bdf-dm-name,
            .bdf-dm-item.bdf-unread .bdf-dm-name {
                color: var(--interactive-active, #ffffff) !important;
                font-weight: 600 !important;
            }

            .bdf-clan-tag {
                display: inline-flex;
                align-items: center;
                margin-left: 6px;
                padding: 1px 4px;
                border-radius: 4px;
                background: rgba(255, 255, 255, 0.08);
                color: #b5bac1;
                font-size: 10px;
                font-weight: 700;
                font-family: var(--font-primary), "gg sans", sans-serif;
                letter-spacing: 0.2px;
                flex-shrink: 0;
            }

            .bdf-mention-badge {
                background: #f23f43;
                color: #ffffff;
                font-size: 11px;
                font-weight: 700;
                min-width: 16px;
                height: 16px;
                padding: 0 5px;
                border-radius: 8px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                margin-left: 6px;
                flex-shrink: 0;
                box-sizing: border-box;
            }

            .bdf-dm-pin {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                color: var(--channels-default, #949ba4);
                opacity: 0.72;
                margin-left: 6px;
                flex-shrink: 0;
            }

            .bdf-btn-remove-dm {
                display: none;
                align-items: center;
                justify-content: center;
                width: 18px;
                height: 18px;
                border-radius: 50%;
                background: transparent;
                border: none;
                color: var(--text-muted, #949ba4);
                cursor: pointer;
                padding: 0;
                margin-left: 6px;
                flex-shrink: 0;
                transition: color 0.12s, background 0.12s;
            }
            .bdf-dm-item:hover .bdf-btn-remove-dm {
                display: inline-flex;
            }
            .bdf-btn-remove-dm:hover {
                color: var(--interactive-active, #ffffff);
                background: rgba(255, 255, 255, 0.12);
            }

            /* Unfiled DMs rendered seamlessly below folders */
            .bdf-unfiled-list {
                display: flex;
                flex-direction: column;
                width: 100%;
                margin: 2px 0 8px 0;
                padding: 0;
                box-sizing: border-box;
            }
            .bdf-unfiled-list .bdf-dm-item {
                margin: 1px 8px;
            }
            .bdf-unfiled-list .bdf-dm-item::before {
                display: none;
            }
            .bdf-load-more {
                margin: 6px 12px 10px;
                padding: 7px 10px;
                border-radius: 4px;
                border: 1px solid var(--border-subtle, #202020);
                background: var(--background-modifier-hover, rgba(255, 255, 255, 0.04));
                color: var(--channels-default, #949ba4);
                font-family: var(--font-primary), "gg sans", sans-serif;
                font-size: 12px;
                font-weight: 600;
                text-align: center;
                cursor: pointer;
                transition: background 0.12s ease, color 0.12s ease;
            }
            .bdf-load-more:hover {
                background: var(--background-modifier-active, rgba(255, 255, 255, 0.08));
                color: var(--interactive-active, #ffffff);
            }

            /* Prevent Discord's virtualizer spacers from leaving giant gaps or jumping when scrolled */
            ul.bdf-managed-ul {
                height: auto !important;
                min-height: var(--bdf-ul-min-h, 0px) !important;
            }
            ul.bdf-managed-ul > li:has(a[href*="/channels/@me/"]),
            ul.bdf-managed-ul > div[style*="height"]:not(:has(h2, a, button)),
            ul.bdf-managed-ul > li[style*="height"]:empty {
                display: none !important;
            }

            /* Drag & Drop Visuals */
            .bdf-drag-ghost {
                position: fixed;
                pointer-events: none;
                z-index: 99999;
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 6px 12px;
                background: var(--background-floating, #141414);
                border: 1px solid var(--brand-500, #9dbfea);
                border-radius: 6px;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
                color: var(--header-primary, #f2f3f5);
                font-size: 13px;
                font-family: var(--font-primary), "gg sans", sans-serif;
                font-weight: 600;
                transform: translate(14px, 14px);
                backdrop-filter: blur(8px);
            }
            .bdf-drag-ghost img {
                width: 22px;
                height: 22px;
                border-radius: 50%;
                object-fit: cover;
            }
            .bdf-drag-ghost svg {
                width: 18px;
                height: 18px;
            }
            .bdf-drop-combine {
                position: relative;
                background: rgba(157, 191, 234, 0.14) !important;
                border-radius: 4px;
                box-shadow: inset 0 0 0 1px var(--brand-500, #9dbfea) !important;
            }
            .bdf-drop-combine::after {
                content: attr(data-bdf-drop-label);
                position: absolute;
                right: 8px;
                top: 50%;
                transform: translateY(-50%);
                font-size: 10px;
                font-weight: 700;
                color: var(--brand-500, #9dbfea);
                background: var(--background-floating, #141414);
                border: 1px solid var(--border-subtle, #202020);
                padding: 2px 6px;
                border-radius: 4px;
                pointer-events: none;
            }
            .bdf-insert-indicator {
                position: absolute;
                left: 8px;
                right: 8px;
                height: 2px;
                background: var(--brand-500, #9dbfea);
                box-shadow: 0 0 6px var(--brand-500, #9dbfea);
                border-radius: 2px;
                pointer-events: none;
                z-index: 100;
            }

            /* Customization Modal */
            .bdf-modal-backdrop {
                position: fixed;
                top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(0, 0, 0, 0.72);
                backdrop-filter: blur(4px);
                z-index: 10000;
                display: flex;
                align-items: center;
                justify-content: center;
                animation: bdfFadeIn 0.15s ease;
            }
            @keyframes bdfFadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            .bdf-modal {
                width: 420px;
                max-width: 90vw;
                background: var(--modal-background, var(--background-primary, #0f0f0f));
                border-radius: 8px;
                border: 1px solid var(--border-subtle, #202020);
                box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65);
                display: flex;
                flex-direction: column;
                overflow: hidden;
                animation: bdfPop 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
            }
            @keyframes bdfPop {
                from { transform: scale(0.94); opacity: 0; }
                to { transform: scale(1); opacity: 1; }
            }
            .bdf-modal-header {
                padding: 16px 18px 12px 18px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 1px solid var(--border-subtle, #202020);
            }
            .bdf-modal-title {
                font-size: 16px;
                font-weight: 700;
                color: var(--header-primary, #f2f3f5);
                display: flex;
                align-items: center;
                gap: 8px;
                font-family: var(--font-primary), "gg sans", sans-serif;
            }
            .bdf-modal-title svg {
                width: 18px;
                height: 18px;
            }
            .bdf-btn-close {
                background: transparent;
                border: none;
                color: var(--text-muted, #949ba4);
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: color 0.12s, background 0.12s;
            }
            .bdf-btn-close:hover {
                color: var(--interactive-active, #ffffff);
                background: var(--background-modifier-hover, rgba(255, 255, 255, 0.08));
            }
            .bdf-modal-body {
                padding: 18px;
                display: flex;
                flex-direction: column;
                gap: 16px;
            }
            .bdf-field {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .bdf-label {
                font-size: 11px;
                font-weight: 700;
                color: var(--header-secondary, #b5bac1);
                text-transform: uppercase;
                letter-spacing: 0.04em;
                font-family: var(--font-primary), "gg sans", sans-serif;
            }
            .bdf-input-name {
                background: var(--input-background, var(--background-tertiary, #181818));
                border: 1px solid var(--border-subtle, #202020);
                border-radius: 4px;
                padding: 9px 11px;
                font-size: 14px;
                color: var(--text-normal, #f2f3f5);
                font-family: var(--font-primary), "gg sans", sans-serif;
                outline: none;
                transition: border-color 0.15s ease, box-shadow 0.15s ease;
            }
            .bdf-input-name:focus {
                border-color: var(--brand-500, #5865f2);
                box-shadow: 0 0 0 2px rgba(88, 101, 242, 0.25);
            }
            .bdf-color-grid {
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 8px;
            }
            .bdf-color-swatch {
                height: 34px;
                border-radius: 6px;
                border: 2px solid transparent;
                cursor: pointer;
                position: relative;
                transition: transform 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease;
            }
            .bdf-color-swatch:hover {
                transform: scale(1.05);
            }
            .bdf-color-swatch.bdf-selected {
                border-color: #ffffff;
                transform: scale(1.06);
                box-shadow: 0 0 8px rgba(255, 255, 255, 0.35);
            }
            .bdf-custom-color-row {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-top: 4px;
                background: var(--input-background, var(--background-tertiary, #181818));
                padding: 7px 11px;
                border-radius: 4px;
                border: 1px solid var(--border-subtle, #202020);
            }
            .bdf-color-picker-input {
                width: 28px;
                height: 28px;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                background: transparent;
                padding: 0;
            }
            .bdf-hex-display {
                font-family: monospace;
                font-size: 13px;
                font-weight: 700;
                color: var(--text-normal, #dbdee1);
            }
            .bdf-modal-footer {
                padding: 12px 18px 16px 18px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: var(--modal-footer-background, var(--background-secondary, #0c0c0c));
                border-top: 1px solid var(--border-subtle, #202020);
            }
            .bdf-btn {
                padding: 7px 16px;
                border-radius: 4px;
                font-size: 13px;
                font-weight: 600;
                cursor: pointer;
                border: none;
                font-family: var(--font-primary), "gg sans", sans-serif;
                transition: background 0.12s ease, transform 0.1s ease;
            }
            .bdf-btn:active {
                transform: scale(0.97);
            }
            .bdf-btn-cancel {
                background: transparent;
                color: var(--text-normal, #dbdee1);
            }
            .bdf-btn-cancel:hover {
                text-decoration: underline;
            }
            .bdf-btn-ungroup {
                background: rgba(242, 63, 66, 0.14);
                color: #f23f42;
                border: 1px solid rgba(242, 63, 66, 0.3);
            }
            .bdf-btn-ungroup:hover {
                background: #f23f42;
                color: #ffffff;
            }
            .bdf-btn-save {
                background: #5865f2;
                color: #ffffff;
            }
            .bdf-btn-save:hover {
                background: #4752c4;
            }
        `);

        // ---------- Discord Flux Stores + React Fiber Data Layer ----------
        const stores = {
            channels: null,
            privateSort: null,
            users: null,
            presence: null,
            readState: null,
            relationship: null,
            selected: null,
            pinned: null
        };
        let navUtils = null;
        let storesWired = false;

        function wireStore(st, fn) {
            if (!st || st.__bdf_wired || typeof st.addChangeListener !== "function") return;
            st.__bdf_wired = true;
            try {
                st.addChangeListener(fn);
                storeCleanups.push(() => {
                    try { st.removeChangeListener(fn); } catch { }
                    delete st.__bdf_wired;
                });
            } catch { }
        }

        function resolveStores() {
            const getS = (name, props, pred) => {
                let s = null;
                try { if (api.stores && api.stores.get) s = api.stores.get(name); } catch { }
                if (!s && props && api.webpack) {
                    try { s = api.webpack.findByProps(props, pred); } catch { }
                }
                return s || null;
            };

            if (!stores.channels) stores.channels = getS("ChannelStore", ["getChannel", "getDMFromUserId"]);
            if (!stores.privateSort) stores.privateSort = getS("PrivateChannelSortStore", ["getPrivateChannelIds"]);
            if (!stores.users) stores.users = getS("UserStore", ["getCurrentUser", "getUser"]);
            if (!stores.presence) stores.presence = getS("PresenceStore", ["getStatus", "isMobileOnline"]);
            if (!stores.readState) stores.readState = getS("ReadStateStore", ["hasUnread", "getMentionCount"]);
            if (!stores.relationship) stores.relationship = getS("RelationshipStore", ["getNickname", "isFriend"]);
            if (!stores.selected) stores.selected = getS("SelectedChannelStore", ["getChannelId", "getCurrentlySelectedChannelId"]);
            if (!stores.pinned) {
                try { stores.pinned = api.stores && api.stores.get ? api.stores.get("PinnedChannelsStore") : null; } catch { }
            }
            if (!navUtils && api.webpack) {
                try { navUtils = api.webpack.findByProps(["transitionTo", "replaceWith"], "transitionTo") || null; } catch { }
            }

            if (!storesWired && (stores.presence || stores.channels || stores.privateSort)) {
                storesWired = true;
                wireStore(stores.channels, () => scheduleReconcile(200));
                wireStore(stores.privateSort, () => scheduleReconcile(150));
                wireStore(stores.selected, () => syncSelectionOnly());
                wireStore(stores.users, () => scheduleSlowReconcile());
                wireStore(stores.presence, () => scheduleSlowReconcile());
                wireStore(stores.readState, () => scheduleSlowReconcile());
                wireStore(stores.relationship, () => scheduleSlowReconcile());
                wireStore(stores.pinned, () => scheduleReconcile(200));
            }
        }
        resolveStores();

        function updateDynamicHidingStyles() {
            // Kept as a no-op hook for saveState() compatibility; .bdf-managed-ul handles hiding Discord's virtualized rows.
        }

        // ---------- Extract Channels & Live Status from React Fiber (only when Flux stores are unavailable) ----------
        function extractChannelsFromFiber(ul) {
            if (stores.channels && stores.privateSort && stores.presence) return;
            try {
                if (!ul) return;
                const key = Object.keys(ul).find(k => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
                let cur = key ? ul[key] : null;
                while (cur) {
                    const props = cur.memoizedProps;
                    if (props) {
                        if (props.channels && typeof props.channels === "object") {
                            Object.keys(props.channels).forEach(id => {
                                cachedChannels[id] = props.channels[id];
                            });
                        }
                        if (Array.isArray(props.privateChannelIds) && props.privateChannelIds.length > 0) {
                            cachedFiberOrder = props.privateChannelIds.map(String);
                        }
                        if (props.channels && Array.isArray(props.privateChannelIds)) break;
                    }
                    cur = cur.return;
                }

                if (!stores.presence) {
                    const renderedLis = ul.querySelectorAll('li:has(a[href*="/channels/@me/"])');
                    for (const li of renderedLis) {
                        const a = li.querySelector('a[href*="/channels/@me/"]');
                        const chId = getChannelIdFromHref(a ? a.getAttribute("href") : null);
                        if (!chId) continue;

                        const lKey = Object.keys(li).find(k => k.startsWith("__reactFiber$"));
                        let lCur = lKey ? li[lKey] : null;
                        while (lCur) {
                            if (lCur.memoizedProps && lCur.memoizedProps.status) {
                                cachedStatus[chId] = {
                                    status: String(lCur.memoizedProps.status).toLowerCase(),
                                    isMobile: !!lCur.memoizedProps.isMobile
                                };
                                break;
                            }
                            lCur = lCur.return;
                        }
                    }
                }
            } catch { }
        }

        function getAllDMChannelIds(ul) {
            resolveStores();
            const seen = new Set();
            const out = [];
            const pushId = (id) => {
                if (!id) return;
                const s = String(id);
                if (!/^\d+$/.test(s) || seen.has(s)) return;
                seen.add(s);
                out.push(s);
            };

            try {
                if (stores.privateSort && typeof stores.privateSort.getPrivateChannelIds === "function") {
                    const ids = stores.privateSort.getPrivateChannelIds();
                    if (Array.isArray(ids)) ids.forEach(pushId);
                }
            } catch { }

            try {
                if (out.length === 0 && stores.channels && typeof stores.channels.getSortedPrivateChannels === "function") {
                    const chs = stores.channels.getSortedPrivateChannels();
                    if (Array.isArray(chs)) chs.forEach(c => pushId(c && c.id));
                }
            } catch { }

            if (out.length === 0 && cachedFiberOrder.length > 0) {
                cachedFiberOrder.forEach(pushId);
            }

            try {
                if (out.length === 0 && stores.channels && typeof stores.channels.getMutablePrivateChannels === "function") {
                    const map = stores.channels.getMutablePrivateChannels() || {};
                    const extra = Object.values(map).sort((a, b) => {
                        const la = a && a.lastMessageId ? BigInt(a.lastMessageId) : 0n;
                        const lb = b && b.lastMessageId ? BigInt(b.lastMessageId) : 0n;
                        return lb > la ? 1 : (lb < la ? -1 : 0);
                    });
                    extra.forEach(c => pushId(c && c.id));
                }
            } catch { }

            if (out.length === 0 && ul) {
                ul.querySelectorAll('a[href*="/channels/@me/"]').forEach(a => {
                    pushId(getChannelIdFromHref(a.getAttribute("href")));
                });
            }

            if (out.length === 0) {
                Object.keys(cachedChannels).forEach(pushId);
            }

            return out;
        }

        function getDefaultAvatar(uid, user) {
            try {
                if (user && user.discriminator && user.discriminator !== "0") {
                    return `https://cdn.discordapp.com/embed/avatars/${Number(user.discriminator) % 5}.png`;
                }
                if (uid && /^\d+$/.test(String(uid))) {
                    return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(uid) >> 22n) % 6n)}.png`;
                }
            } catch { }
            return "https://cdn.discordapp.com/embed/avatars/0.png";
        }

        function formatActivityText(uid) {
            try {
                if (!uid || !stores.presence || typeof stores.presence.getActivities !== "function") return "";
                const acts = stores.presence.getActivities(uid);
                if (!Array.isArray(acts) || acts.length === 0) return "";
                const custom = acts.find(a => a && a.type === 4 && (a.state || (a.emoji && a.emoji.name)));
                if (custom) {
                    const em = custom.emoji && !custom.emoji.id && custom.emoji.name ? custom.emoji.name + " " : "";
                    return (em + (custom.state || "")).trim();
                }
                const act = acts.find(a => a && a.name);
                if (act) {
                    const prefix = act.type === 2 ? "Listening to " : act.type === 3 ? "Watching " : act.type === 1 ? "Streaming " : "Playing ";
                    return prefix + act.name;
                }
            } catch { }
            return "";
        }

        function getChannelInfo(channelId) {
            channelId = String(channelId);
            resolveStores();

            let ch = null;
            try { if (stores.channels && stores.channels.getChannel) ch = stores.channels.getChannel(channelId); } catch { }
            if (!ch) ch = cachedChannels[channelId];

            const fallbackStatus = cachedStatus[channelId] || { status: "offline", isMobile: false };
            let unreadCount = 0;
            let hasUnread = false;
            let isPinned = false;
            try {
                if (stores.readState) {
                    if (stores.readState.getMentionCount) unreadCount = Number(stores.readState.getMentionCount(channelId)) || 0;
                    if (stores.readState.hasUnread) hasUnread = !!stores.readState.hasUnread(channelId);
                }
                if (stores.pinned && stores.pinned.isPinned) isPinned = !!stores.pinned.isPinned(channelId);
            } catch { }

            if (ch) {
                const rawRecs = Array.isArray(ch.rawRecipients) ? ch.rawRecipients : [];
                const recIds = Array.isArray(ch.recipients) ? ch.recipients : rawRecs.map(r => r && r.id).filter(Boolean);
                const isGroup = ch.type === 3 || recIds.length > 1;

                if (isGroup) {
                    const recUsers = recIds.map(id => {
                        try { return (stores.users && stores.users.getUser && stores.users.getUser(id)) || rawRecs.find(r => r && String(r.id) === String(id)); } catch { return null; }
                    }).filter(Boolean);
                    const name = ch.name || recUsers.map(u => u.globalName || u.username).filter(Boolean).join(", ") || "Group DM";
                    const avatar = ch.icon
                        ? `https://cdn.discordapp.com/channel-icons/${ch.id}/${ch.icon}.webp?size=64`
                        : "https://cdn.discordapp.com/embed/avatars/1.png";
                    return { id: channelId, name, avatar, status: "none", isMobile: false, clan: null, subtext: recIds.length ? `${recIds.length + 1} Members` : "", unreadCount, hasUnread, isPinned, isGroup: true };
                }

                const uid = recIds[0] || (rawRecs[0] && rawRecs[0].id);
                let user = rawRecs[0] || null;
                try { if (uid && stores.users && stores.users.getUser) user = stores.users.getUser(uid) || user; } catch { }

                let nick = null;
                try { if (uid && stores.relationship && stores.relationship.getNickname) nick = stores.relationship.getNickname(uid); } catch { }

                const name = ch.name || nick || (user && (user.globalName || user.username)) || "Direct Message";
                const avatar = (user && user.avatar)
                    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=64`
                    : getDefaultAvatar(uid, user);
                const clan = (user && (user.clan || user.primaryGuild || user.primary_guild)) || null;

                let status = fallbackStatus.status;
                let isMobile = fallbackStatus.isMobile;
                try {
                    if (uid && stores.presence) {
                        if (stores.presence.getStatus) status = String(stores.presence.getStatus(uid) || "offline").toLowerCase();
                        if (stores.presence.isMobileOnline) isMobile = !!stores.presence.isMobileOnline(uid);
                    }
                } catch { }

                const subtext = formatActivityText(uid);
                return { id: channelId, name, avatar, status, isMobile, clan, subtext, unreadCount, hasUnread, isPinned, isGroup: false };
            }

            // Fallback from DOM if previously rendered
            const a = document.querySelector(`a[href*="/channels/@me/${channelId}"]`);
            if (a) {
                const nameEl = a.querySelector('[class*="name_"], [class*="channelName_"], [class*="username_"]');
                const img = a.querySelector('img[class*="avatar_"], img');
                const name = (nameEl ? nameEl.innerText || nameEl.textContent : "").trim() || "Direct Message";
                const avatar = img ? img.src : "https://cdn.discordapp.com/embed/avatars/0.png";
                return { id: channelId, name, avatar, status: fallbackStatus.status, isMobile: fallbackStatus.isMobile, clan: null, subtext: "", unreadCount, hasUnread, isPinned, isGroup: false };
            }

            return { id: channelId, name: "Direct Message", avatar: "https://cdn.discordapp.com/embed/avatars/0.png", status: "offline", isMobile: false, clan: null, subtext: "", unreadCount, hasUnread, isPinned, isGroup: false };
        }

        // ---------- Customization Modal Dialog ----------
        function showFolderModal(folder, isNew = false) {
            const backdrop = document.createElement("div");
            backdrop.className = "bdf-modal-backdrop";

            let curColor = folder.color || "#f0b232";

            backdrop.innerHTML = `
                <div class="bdf-modal">
                    <div class="bdf-modal-header">
                        <div class="bdf-modal-title">
                            ${ICONS.folder(curColor)}
                            <span>${isNew ? "Create DM Folder" : "Edit DM Folder"}</span>
                        </div>
                        <button type="button" class="bdf-btn-close">${ICONS.close}</button>
                    </div>
                    <div class="bdf-modal-body">
                        <div class="bdf-field">
                            <label class="bdf-label">Folder Name</label>
                            <input type="text" class="bdf-input-name" placeholder="e.g. Friends, Work, Gaming..." value="${(folder.name || "Folder").replace(/"/g, '&quot;')}" maxlength="32">
                        </div>
                        <div class="bdf-field">
                            <label class="bdf-label">Folder Color</label>
                            <div class="bdf-color-grid"></div>
                            <div class="bdf-custom-color-row">
                                <input type="color" class="bdf-color-picker-input" value="${curColor}">
                                <span class="bdf-hex-display">${curColor.toUpperCase()}</span>
                            </div>
                        </div>
                    </div>
                    <div class="bdf-modal-footer">
                        ${!isNew ? `<button type="button" class="bdf-btn bdf-btn-ungroup">Ungroup</button>` : `<div></div>`}
                        <div style="display: flex; gap: 8px;">
                            <button type="button" class="bdf-btn bdf-btn-cancel">Cancel</button>
                            <button type="button" class="bdf-btn bdf-btn-save">Save</button>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(backdrop);

            const modal = backdrop.querySelector(".bdf-modal");
            const inputName = modal.querySelector(".bdf-input-name");
            const grid = modal.querySelector(".bdf-color-grid");
            const colorPicker = modal.querySelector(".bdf-color-picker-input");
            const hexDisplay = modal.querySelector(".bdf-hex-display");
            const titleIcon = modal.querySelector(".bdf-modal-title .bdf-icon-svg");

            function updateColor(hex) {
                curColor = hex;
                colorPicker.value = hex;
                hexDisplay.textContent = hex.toUpperCase();
                hexDisplay.style.color = hex;
                if (titleIcon) titleIcon.setAttribute("fill", hex);
                grid.querySelectorAll(".bdf-color-swatch").forEach(sw => {
                    sw.classList.toggle("bdf-selected", sw.getAttribute("data-hex").toLowerCase() === hex.toLowerCase());
                });
            }

            PRESET_COLORS.forEach(c => {
                const sw = document.createElement("button");
                sw.type = "button";
                sw.className = "bdf-color-swatch" + (c.hex.toLowerCase() === curColor.toLowerCase() ? " bdf-selected" : "");
                sw.style.background = c.hex;
                sw.setAttribute("data-hex", c.hex);
                sw.title = c.name;
                sw.addEventListener("click", () => updateColor(c.hex));
                grid.appendChild(sw);
            });

            colorPicker.addEventListener("input", (e) => updateColor(e.target.value));

            function close() {
                backdrop.style.opacity = "0";
                setTimeout(() => backdrop.remove(), 150);
            }

            modal.querySelector(".bdf-btn-close").addEventListener("click", close);
            modal.querySelector(".bdf-btn-cancel").addEventListener("click", close);
            backdrop.addEventListener("click", (e) => {
                if (e.target === backdrop) close();
            });

            const ungroupBtn = modal.querySelector(".bdf-btn-ungroup");
            if (ungroupBtn) {
                ungroupBtn.addEventListener("click", () => {
                    const idx = state.folders.findIndex(f => f.id === folder.id);
                    if (idx !== -1) {
                        state.folders.splice(idx, 1);
                        saveState();
                        reconcileFolders();
                    }
                    close();
                });
            }

            function handleSave() {
                const finalName = inputName.value.trim() || "Folder";
                folder.name = finalName;
                folder.color = curColor;
                saveState();
                reconcileFolders();
                close();
            }

            modal.querySelector(".bdf-btn-save").addEventListener("click", handleSave);
            inputName.addEventListener("keydown", (e) => {
                if (e.key === "Enter") handleSave();
                if (e.key === "Escape") close();
            });

            setTimeout(() => {
                inputName.focus();
                inputName.select();
            }, 50);
        }

        // ---------- DOM Helper: Find Sidebar & DMs ----------
        function getDMNav() {
            return document.querySelector('nav[class*="privateChannels_"], nav[aria-label*="Private Channels"], nav[aria-label*="Bezpośrednie"]');
        }

        function getDMListUl() {
            const nav = getDMNav();
            if (!nav) return null;
            return nav.querySelector('ul[class*="content_"]') || nav.querySelector('ul');
        }

        function getChannelIdFromHref(href) {
            if (!href) return null;
            const m = href.match(/\/channels\/@me\/(\d+)/);
            return m ? m[1] : null;
        }

        function esc(s) {
            return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
                "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
            }[c]));
        }

        function createDMItemEl(chId, ul, folder, activeChId) {
            const info = getChannelInfo(chId);
            const itemEl = document.createElement("div");
            const isSelected = !!activeChId && String(chId) === String(activeChId);
            const isUnread = !isSelected && (info.hasUnread || info.unreadCount > 0);

            itemEl.className = "bdf-dm-item" +
                (folder ? "" : " bdf-unfiled") +
                (isSelected ? " bdf-selected" : "") +
                (isUnread ? " bdf-unread" : "");
            itemEl.setAttribute("data-channel-id", chId);
            if (folder) {
                itemEl.setAttribute("data-folder-id", folder.id);
                itemEl.style.setProperty("--bdf-item-color", folder.color);
                itemEl.style.setProperty("--bdf-item-glow", folder.color + "44");
            }

            // Status indicator (including mobile phone badge)
            let statusHtml = "";
            if (!info.isGroup && info.status !== "none") {
                const isMobOnline = info.isMobile && info.status === "online";
                let statusInner = "";
                let statusCls = "bdf-status-" + (info.status || "offline");
                if (isMobOnline) {
                    statusCls = "bdf-status-mobile";
                    statusInner = ICONS.mobile;
                } else if (info.status === "dnd") {
                    statusInner = '<span class="bdf-dnd-minus"></span>';
                } else if (info.status === "idle") {
                    statusInner = '<span class="bdf-idle-moon"></span>';
                }
                const statusTitle = (info.status || "offline").toUpperCase() + (isMobOnline ? " (MOBILE)" : "");
                statusHtml = `<span class="bdf-dm-status-dot ${statusCls}" title="${esc(statusTitle)}">${statusInner}</span>`;
            }

            const clanHtml = (info.clan && info.clan.tag)
                ? `<span class="bdf-clan-tag">${esc(info.clan.tag)}</span>`
                : "";
            const subtextHtml = info.subtext
                ? `<div class="bdf-dm-subtext" title="${esc(info.subtext)}">${esc(info.subtext)}</div>`
                : "";
            const pinHtml = (!folder && info.isPinned)
                ? `<span class="bdf-dm-pin" title="Pinned">${ICONS.pin}</span>`
                : "";
            const mentionHtml = info.unreadCount > 0
                ? `<span class="bdf-mention-badge">${info.unreadCount > 99 ? "99+" : info.unreadCount}</span>`
                : "";

            itemEl.innerHTML = `
                <div class="bdf-dm-avatar-wrap">
                    <img src="${esc(info.avatar)}" class="bdf-dm-avatar" draggable="false" loading="lazy" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                    ${statusHtml}
                </div>
                <div class="bdf-dm-main">
                    <div class="bdf-dm-text-wrap">
                        <span class="bdf-dm-name" title="${esc(info.name)}">${esc(info.name)}</span>
                        ${clanHtml}
                    </div>
                    ${subtextHtml}
                </div>
                ${pinHtml}
                ${mentionHtml}
            `;

            if (folder) {
                const removeBtn = document.createElement("button");
                removeBtn.type = "button";
                removeBtn.className = "bdf-btn-remove-dm";
                removeBtn.title = "Remove from folder";
                removeBtn.setAttribute("aria-label", "Remove from folder");
                removeBtn.innerHTML = ICONS.close;
                removeBtn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    folder.channelIds = (folder.channelIds || []).filter(id => id !== chId);
                    saveState();
                    reconcileFolders();
                });
                itemEl.appendChild(removeBtn);
            }

            itemEl.addEventListener("click", () => {
                if (justDragged) return;
                syncSelectionOnly(chId);
                const liveUl = getDMListUl() || ul;
                const nativeA = liveUl && liveUl.querySelector(`a[href*="/channels/@me/${chId}"]`);
                if (nativeA) {
                    nativeA.click();
                } else if (navUtils && typeof navUtils.transitionTo === "function") {
                    navUtils.transitionTo(`/channels/@me/${chId}`);
                } else {
                    history.pushState(null, "", `/channels/@me/${chId}`);
                    window.dispatchEvent(new PopStateEvent("popstate"));
                }
            });

            itemEl.addEventListener("contextmenu", (e) => {
                const liveUl = getDMListUl() || ul;
                const nativeA = liveUl && liveUl.querySelector(`a[href*="/channels/@me/${chId}"]`);
                if (nativeA) {
                    e.preventDefault();
                    nativeA.dispatchEvent(new MouseEvent("contextmenu", {
                        bubbles: true,
                        cancelable: true,
                        view: window,
                        clientX: e.clientX,
                        clientY: e.clientY
                    }));
                }
            });

            return { el: itemEl, info, isUnread };
        }

        function getActiveChannelId() {
            try {
                if (stores.selected && stores.selected.getChannelId) {
                    const id = stores.selected.getChannelId();
                    if (id) return String(id);
                }
            } catch { }
            const m = (window.location.pathname || "").match(/\/channels\/@me\/(\d+)/);
            return m ? m[1] : "";
        }

        function syncSelectionOnly(forcedChId) {
            const rootContainer = document.getElementById("bdf-folders-container");
            if (!rootContainer) return;
            const activeChId = forcedChId ? String(forcedChId) : getActiveChannelId();
            const prev = rootContainer.querySelectorAll(".bdf-dm-item.bdf-selected");
            prev.forEach(el => {
                if (el.getAttribute("data-channel-id") !== activeChId) el.classList.remove("bdf-selected");
            });
            if (activeChId) {
                const next = rootContainer.querySelectorAll(`.bdf-dm-item[data-channel-id="${activeChId}"]`);
                next.forEach(el => {
                    el.classList.add("bdf-selected");
                    el.classList.remove("bdf-unread");
                });
            }
        }

        function isChannelUnreadFast(chId, ul) {
            try {
                if (stores.readState) {
                    if (stores.readState.getMentionCount && stores.readState.getMentionCount(chId) > 0) return true;
                    if (stores.readState.hasUnread && stores.readState.hasUnread(chId)) return true;
                }
            } catch { }
            if (ul) {
                const nativeA = ul.querySelector(`a[href*="/channels/@me/${chId}"]`);
                const nativeLi = nativeA && (nativeA.closest("li") || nativeA.parentElement);
                if (nativeLi && nativeLi.querySelector('[class*="badge_"], [class*="numberBadge_"], [class*="unread_"]')) {
                    return true;
                }
            }
            return false;
        }

        function appendMoreUnfiled(step = 50) {
            const unfiledContainer = document.getElementById("bdf-unfiled-section");
            const ul = getDMListUl();
            if (!unfiledContainer || !ul || unfiledLimit >= lastUnfiledIds.length) return;
            const start = unfiledLimit;
            const end = Math.min(lastUnfiledIds.length, start + step);
            unfiledLimit = end;
            const activeChId = getActiveChannelId();
            const oldBtn = unfiledContainer.querySelector(".bdf-load-more");
            if (oldBtn) oldBtn.remove();
            const frag = document.createDocumentFragment();
            for (let i = start; i < end; i++) {
                frag.appendChild(createDMItemEl(lastUnfiledIds[i], ul, null, activeChId).el);
            }
            if (end < lastUnfiledIds.length) {
                frag.appendChild(makeLoadMoreBtn(lastUnfiledIds.length - end));
            }
            unfiledContainer.appendChild(frag);
        }

        function makeLoadMoreBtn(remaining) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "bdf-load-more";
            btn.textContent = `Show more (${remaining} more)`;
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                appendMoreUnfiled(60);
            });
            return btn;
        }

        function ensureScrollPaging(scroller) {
            if (!scroller || scroller.__bdf_scroll_paging) return;
            scroller.__bdf_scroll_paging = true;
            scroller.addEventListener("scroll", () => {
                if (!running || unfiledLimit >= lastUnfiledTotal) return;
                if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 450) {
                    appendMoreUnfiled(50);
                }
            }, { passive: true });
        }

        // ---------- Reconcile Folders + Windowed Unfiled DM List (Virtualizer-safe & Fast) ----------
        function reconcileFolders() {
            if (!running) return;
            try {
                const ul = getDMListUl();
                if (!ul || !ul.parentElement) return;

                const host = ul.parentElement;
                const scroller = ul.closest('[class*="scroller_"]') || host;
                ensureScrollPaging(scroller);

                resolveStores();
                extractChannelsFromFiber(ul);

                if (!state.folders || state.folders.length === 0) {
                    const reloaded = loadState();
                    if (reloaded.folders && reloaded.folders.length > 0) {
                        state = reloaded;
                    }
                }

                const visibleFolders = (state.folders || []).filter(f => f.channelIds && f.channelIds.length > 0);
                let rootContainer = host.querySelector("#bdf-folders-container") || document.getElementById("bdf-folders-container");

                // If there are zero folders, hand full control back to native Discord
                if (visibleFolders.length === 0) {
                    ul.classList.remove("bdf-managed-ul");
                    ul.style.removeProperty("--bdf-ul-min-h");
                    lastRenderSig = "";
                    lastUnfiledIds = [];
                    lastUnfiledTotal = 0;
                    if (rootContainer) rootContainer.remove();
                    return;
                }

                // Measure Friends + Direct Messages top section height cleanly without layout thrashing
                ul.classList.add("bdf-managed-ul");
                const headerAnchor = ul.querySelector('[class*="privateChannelsHeaderContainer"]') || ul.querySelector('h2');
                if (headerAnchor && headerAnchor.isConnected) {
                    const childCount = ul.children.length;
                    if (lastTopHeight === 0 || childCount !== lastUlChildCount) {
                        lastUlChildCount = childCount;
                        const topH = headerAnchor.getBoundingClientRect().bottom - ul.getBoundingClientRect().top;
                        if (topH > 20) {
                            lastTopHeight = Math.ceil(topH);
                            ul.style.setProperty("--bdf-ul-min-h", lastTopHeight + "px");
                        }
                    }
                } else if (lastTopHeight > 0) {
                    ul.style.setProperty("--bdf-ul-min-h", lastTopHeight + "px");
                }

                if (!rootContainer) {
                    rootContainer = document.createElement("div");
                    rootContainer.id = "bdf-folders-container";
                    rootContainer.className = "bdf-folders-root";
                    lastRenderSig = "";
                }

                // Anchor directly after ul inside ul.parentElement (outside React's ListThin reconciliation!)
                if (rootContainer.parentElement !== host || ul.nextElementSibling !== rootContainer) {
                    host.insertBefore(rootContainer, ul.nextSibling);
                }

                const activeChId = getActiveChannelId();

                const folderedSet = new Set();
                visibleFolders.forEach(f => f.channelIds.forEach(id => folderedSet.add(String(id))));
                const allDMIds = getAllDMChannelIds(ul);
                const unfiledIds = allDMIds.filter(id => !folderedSet.has(id));
                lastUnfiledIds = unfiledIds;
                lastUnfiledTotal = unfiledIds.length;

                const shownUnfiledIds = unfiledIds.slice(0, unfiledLimit);

                // Build deterministic render signature ONLY for visible items (skip collapsed folder internals!)
                const sigParts = [];
                const folderMeta = [];
                for (const f of visibleFolders) {
                    if (f.collapsed) {
                        let anyUnread = false;
                        for (const id of f.channelIds) {
                            if (isChannelUnreadFast(id, ul)) { anyUnread = true; break; }
                        }
                        sigParts.push(`FC|${f.id}|${f.name}|${f.color}|${f.channelIds.length}|${anyUnread ? 1 : 0}`);
                        folderMeta.push({ folder: f, hasUnread: anyUnread, infos: null });
                    } else {
                        const infos = [];
                        const memParts = [];
                        let anyUnread = false;
                        for (const id of f.channelIds) {
                            const info = getChannelInfo(id);
                            if (info.hasUnread || info.unreadCount > 0) anyUnread = true;
                            infos.push({ id, info });
                            memParts.push(`${id}:${info.name}:${info.avatar}:${info.status}:${info.isMobile ? 1 : 0}:${info.unreadCount}:${info.hasUnread ? 1 : 0}:${info.subtext}`);
                        }
                        sigParts.push(`FO|${f.id}|${f.name}|${f.color}|${memParts.join(",")}`);
                        folderMeta.push({ folder: f, hasUnread: anyUnread, infos });
                    }
                }
                for (const id of shownUnfiledIds) {
                    const info = getChannelInfo(id);
                    sigParts.push(`U|${id}:${info.name}:${info.avatar}:${info.status}:${info.isMobile ? 1 : 0}:${info.unreadCount}:${info.hasUnread ? 1 : 0}:${info.isPinned ? 1 : 0}:${info.subtext}`);
                }
                sigParts.push(`T|${unfiledIds.length}|${shownUnfiledIds.length}`);
                const nextSig = sigParts.join(";");

                if (nextSig === lastRenderSig && rootContainer.children.length > 0) {
                    syncSelectionOnly(activeChId);
                    return;
                }
                lastRenderSig = nextSig;

                function moveFolder(folderId, delta) {
                    const visIdx = visibleFolders.findIndex(f => f.id === folderId);
                    const targetVisIdx = visIdx + delta;
                    if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visibleFolders.length) return;
                    const aIdx = state.folders.indexOf(visibleFolders[visIdx]);
                    const bIdx = state.folders.indexOf(visibleFolders[targetVisIdx]);
                    if (aIdx === -1 || bIdx === -1) return;
                    const tmp = state.folders[aIdx];
                    state.folders[aIdx] = state.folders[bIdx];
                    state.folders[bIdx] = tmp;
                    saveState();
                    reconcileFolders();
                }

                const frag = document.createDocumentFragment();

                for (let vIdx = 0; vIdx < folderMeta.length; vIdx++) {
                    const { folder, hasUnread } = folderMeta[vIdx];
                    const isFirst = vIdx === 0;
                    const isLast = vIdx === folderMeta.length - 1;

                    const block = document.createElement("div");
                    block.className = "bdf-folder-block";
                    block.setAttribute("data-folder-id", folder.id);
                    block.style.setProperty("--bdf-folder-color", folder.color);

                    const header = document.createElement("div");
                    header.className = "bdf-folder-header" + (folder.collapsed ? " bdf-collapsed" : "");
                    header.setAttribute("data-folder-id", folder.id);

                    header.innerHTML = `
                        <div class="bdf-left">
                            <span class="bdf-chevron">${ICONS.chevron}</span>
                            <span class="bdf-icon-wrap">${ICONS.folder(folder.color)}</span>
                            <span class="bdf-name" title="${esc(folder.name)}">${esc(folder.name)}</span>
                            <span class="bdf-badge">${folder.channelIds.length}</span>
                            ${hasUnread && folder.collapsed ? `<span class="bdf-unread-dot" title="New message in folder!"></span>` : ``}
                        </div>
                        <div class="bdf-actions">
                            <button type="button" class="bdf-btn-action bdf-action-up" title="Move folder up"${isFirst ? " disabled" : ""}>
                                ${ICONS.arrowUp}
                            </button>
                            <button type="button" class="bdf-btn-action bdf-action-down" title="Move folder down"${isLast ? " disabled" : ""}>
                                ${ICONS.arrowDown}
                            </button>
                            <button type="button" class="bdf-btn-action bdf-action-edit" title="Edit folder (name / color)">
                                ${ICONS.settings}
                            </button>
                            <button type="button" class="bdf-btn-action bdf-action-ungroup" title="Ungroup folder">
                                ${ICONS.trash}
                            </button>
                        </div>
                    `;

                    header.addEventListener("click", (e) => {
                        if (justDragged) return;
                        if (e.target.closest(".bdf-actions")) return;
                        folder.collapsed = !folder.collapsed;
                        saveState();
                        reconcileFolders();
                    });

                    header.addEventListener("contextmenu", (e) => {
                        e.preventDefault();
                        showFolderModal(folder, false);
                    });

                    header.addEventListener("dblclick", (e) => {
                        e.preventDefault();
                        showFolderModal(folder, false);
                    });

                    const upBtn = header.querySelector(".bdf-action-up");
                    if (upBtn) upBtn.addEventListener("click", (e) => { e.stopPropagation(); moveFolder(folder.id, -1); });
                    const downBtn = header.querySelector(".bdf-action-down");
                    if (downBtn) downBtn.addEventListener("click", (e) => { e.stopPropagation(); moveFolder(folder.id, 1); });
                    const editBtn = header.querySelector(".bdf-action-edit");
                    if (editBtn) editBtn.addEventListener("click", (e) => { e.stopPropagation(); showFolderModal(folder, false); });
                    const ungroupBtn = header.querySelector(".bdf-action-ungroup");
                    if (ungroupBtn) {
                        ungroupBtn.addEventListener("click", (e) => {
                            e.stopPropagation();
                            const idx = state.folders.findIndex(f => f.id === folder.id);
                            if (idx !== -1) {
                                state.folders.splice(idx, 1);
                                saveState();
                                reconcileFolders();
                            }
                        });
                    }

                    block.appendChild(header);

                    // Only build member DOM nodes when folder is expanded
                    if (!folder.collapsed) {
                        const itemsContainer = document.createElement("div");
                        itemsContainer.className = "bdf-folder-items";
                        for (const chId of folder.channelIds) {
                            itemsContainer.appendChild(createDMItemEl(chId, ul, folder, activeChId).el);
                        }
                        block.appendChild(itemsContainer);
                    }

                    frag.appendChild(block);
                }

                // Render windowed batch of unfiled DMs below folders (more append smoothly on scroll)
                const unfiledContainer = document.createElement("div");
                unfiledContainer.id = "bdf-unfiled-section";
                unfiledContainer.className = "bdf-unfiled-list";
                for (const chId of shownUnfiledIds) {
                    unfiledContainer.appendChild(createDMItemEl(chId, ul, null, activeChId).el);
                }
                if (shownUnfiledIds.length < unfiledIds.length) {
                    unfiledContainer.appendChild(makeLoadMoreBtn(unfiledIds.length - shownUnfiledIds.length));
                }
                frag.appendChild(unfiledContainer);

                rootContainer.replaceChildren(frag);
            } catch (err) {
                api.log("reconcile error:", err && err.message ? err.message : String(err));
            }
        }

        function scheduleReconcile(delay = 140) {
            if (!running) return;
            clearTimeout(reconcileTimer);
            reconcileTimer = setTimeout(() => {
                if (!running || !getDMListUl()) return;
                reconcileFolders();
            }, delay);
        }

        function scheduleSlowReconcile() {
            if (!running || slowReconcileTimer || !getDMListUl()) return;
            slowReconcileTimer = setTimeout(() => {
                slowReconcileTimer = null;
                if (!running || !getDMListUl()) return;
                reconcileFolders();
            }, 900);
        }

        // ---------- Drag & Drop Interaction Engine ----------
        let dragState = null;
        let ghostEl = null;
        let insertLineEl = null;
        let currentDropTarget = null;
        let currentDropAction = null;

        function removeDropVisuals() {
            if (ghostEl) {
                ghostEl.remove();
                ghostEl = null;
            }
            if (insertLineEl) {
                insertLineEl.remove();
                insertLineEl = null;
            }
            document.querySelectorAll(".bdf-drop-combine").forEach(el => {
                el.classList.remove("bdf-drop-combine");
                el.removeAttribute("data-bdf-drop-label");
            });
            document.querySelectorAll(".bdf-folder-header.bdf-drop-hover").forEach(el => {
                el.classList.remove("bdf-drop-hover");
            });
            currentDropTarget = null;
            currentDropAction = null;
        }

        function findDMItemElement(el) {
            if (!el || !el.closest) return null;
            return el.closest('.bdf-dm-item, li:has(a[href*="/channels/@me/"]), [role="listitem"]:has(a[href*="/channels/@me/"])');
        }

        function getDMChannelIdFromElement(el) {
            if (!el) return null;
            if (el.getAttribute && el.getAttribute("data-channel-id")) return el.getAttribute("data-channel-id");
            const li = findDMItemElement(el) || (el.closest && el.closest('a[href*="/channels/@me/"]'));
            if (!li) return null;
            if (li.getAttribute && li.getAttribute("data-channel-id")) return li.getAttribute("data-channel-id");
            if (li.tagName === "A") return getChannelIdFromHref(li.getAttribute("href"));
            const a = li.querySelector('a[href*="/channels/@me/"]');
            return getChannelIdFromHref(a ? a.getAttribute("href") : null);
        }

        function getDMTitle(li) {
            if (!li) return "Direct Message";
            const nameEl = li.querySelector('.bdf-dm-name, [class*="name_"], [class*="channelName_"], [class*="username_"]') || li.querySelector('a');
            return (nameEl ? nameEl.innerText || nameEl.textContent : "Direct Message").trim().split("\n")[0] || "Direct Message";
        }

        const onDragStart = (e) => {
            if (!running) return;
            const t = e.target;
            if (dragState || (t && t.closest && t.closest('#bdf-folders-container, nav[class*="privateChannels_"], nav[aria-label*="Private Channels"], nav[aria-label*="Bezpośrednie"]'))) {
                e.preventDefault();
            }
        };

        const onDragMouseDown = (e) => {
            if (!running || e.button !== 0) return; // Left click only
            const t = e.target;
            if (!t || !t.closest) return;
            if (t.closest("button") || t.closest(".bdf-actions")) return;
            if (!t.closest('#bdf-folders-container, nav[class*="privateChannels_"], nav[aria-label*="Private Channels"], nav[aria-label*="Bezpośrednie"]')) return;

            // 1. Dragging a FOLDER HEADER to reorder folders
            const folderHeader = t.closest(".bdf-folder-header");
            if (folderHeader) {
                const fId = folderHeader.getAttribute("data-folder-id");
                const folder = findFolderById(fId);
                if (folder) {
                    dragState = {
                        type: "folder",
                        folderId: fId,
                        folder: folder,
                        sourceEl: folderHeader,
                        startX: e.clientX,
                        startY: e.clientY,
                        isDragging: false
                    };
                    return;
                }
            }

            // 2. Dragging a DM ITEM (either inside a folder, inside #bdf-unfiled-section, or native <li>)
            const itemLi = findDMItemElement(t) || t.closest('a[href*="/channels/@me/"]');
            if (!itemLi) return;

            const channelId = getDMChannelIdFromElement(itemLi);
            if (!channelId || !/^\d+$/.test(String(channelId))) return;

            const channelInfo = getChannelInfo(channelId);
            const title = channelInfo.name || getDMTitle(itemLi);
            const avatar = channelInfo.avatar;

            dragState = {
                type: "dm",
                channelId: String(channelId),
                title: title,
                avatar: avatar,
                sourceLi: itemLi,
                startX: e.clientX,
                startY: e.clientY,
                isDragging: false
            };
        };

        const onDragMouseMove = (e) => {
            if (!dragState) return;
            try {
                if (!dragState.isDragging) {
                    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
                    if (dist > 5) {
                        dragState.isDragging = true;
                        justDragged = true;

                        ghostEl = document.createElement("div");
                        ghostEl.className = "bdf-drag-ghost";

                        if (dragState.type === "folder") {
                            ghostEl.innerHTML = `
                                ${ICONS.folder(dragState.folder.color)}
                                <span>${esc(dragState.folder.name)}</span>
                            `;
                        } else {
                            ghostEl.innerHTML = `
                                <img src="${esc(dragState.avatar)}" draggable="false" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                                <span>${esc(dragState.title)}</span>
                            `;
                        }
                        document.body.appendChild(ghostEl);

                        insertLineEl = document.createElement("div");
                        insertLineEl.className = "bdf-insert-indicator";
                        insertLineEl.style.display = "none";
                        document.body.appendChild(insertLineEl);
                    } else {
                        return;
                    }
                }

                if (ghostEl) {
                    ghostEl.style.left = e.clientX + "px";
                    ghostEl.style.top = e.clientY + "px";
                }

                const elementsUnder = document.elementsFromPoint(e.clientX, e.clientY);
                let hitTarget = null;
                let hitAction = null;

                // A. DRAGGING A FOLDER (Reordering folders)
                if (dragState.type === "folder") {
                    for (const el of elementsUnder) {
                        if (el === ghostEl || el === insertLineEl) continue;

                        const targetHeader = el.closest(".bdf-folder-header");
                        if (targetHeader && targetHeader.getAttribute("data-folder-id") !== dragState.folderId) {
                            hitTarget = targetHeader;
                            const rect = targetHeader.getBoundingClientRect();
                            hitAction = (e.clientY < rect.top + rect.height / 2) ? "REORDER_FOLDER_BEFORE" : "REORDER_FOLDER_AFTER";
                            break;
                        }
                    }
                }
                // B. DRAGGING A DM ITEM
                else if (dragState.type === "dm") {
                    for (const el of elementsUnder) {
                        if (el === ghostEl || el === insertLineEl) continue;

                        const folderHeader = el.closest(".bdf-folder-header");
                        if (folderHeader) {
                            const fId = folderHeader.getAttribute("data-folder-id");
                            const folder = findFolderById(fId);
                            if (folder && !folder.channelIds.includes(dragState.channelId)) {
                                hitTarget = folderHeader;
                                hitAction = "ADD_TO_FOLDER";
                                break;
                            }
                            if (folder) break; // Hovering own folder header: do not fall through to MOVE_OUT
                        }

                        const dmItem = findDMItemElement(el);
                        if (dmItem && dmItem !== dragState.sourceLi) {
                            const targetChId = getDMChannelIdFromElement(dmItem);
                            if (targetChId && targetChId !== dragState.channelId) {
                                const sourceFolder = findFolderOfChannel(dragState.channelId);
                                const targetFolder = findFolderOfChannel(targetChId);

                                if (targetFolder && sourceFolder && targetFolder.id === sourceFolder.id) {
                                    hitTarget = dmItem;
                                    const rect = dmItem.getBoundingClientRect();
                                    hitAction = (e.clientY < rect.top + rect.height / 2) ? "INSERT_BEFORE" : "INSERT_AFTER";
                                } else if (targetFolder) {
                                    hitTarget = targetFolder;
                                    hitAction = "ADD_TO_FOLDER_VIA_ITEM";
                                } else {
                                    hitTarget = dmItem;
                                    hitAction = "CREATE_FOLDER";
                                }
                                break;
                            }
                        }

                        if (!el.closest(".bdf-folder-block")) {
                            const unfiledZone = el.closest('#bdf-unfiled-section, ul[class*="content_"]');
                            if (unfiledZone) {
                                const sourceFolder = findFolderOfChannel(dragState.channelId);
                                if (sourceFolder) {
                                    hitTarget = unfiledZone;
                                    hitAction = "MOVE_OUT";
                                    break;
                                }
                            }
                        }
                    }
                }

                if (currentDropTarget !== hitTarget || currentDropAction !== hitAction) {
                    removeDropVisuals();
                    currentDropTarget = hitTarget;
                    currentDropAction = hitAction;

                    if (hitAction === "CREATE_FOLDER" && hitTarget) {
                        hitTarget.classList.add("bdf-drop-combine");
                        hitTarget.setAttribute("data-bdf-drop-label", "+ New Folder");
                    } else if (hitAction === "ADD_TO_FOLDER" && hitTarget) {
                        hitTarget.classList.add("bdf-drop-hover");
                    } else if (hitAction === "ADD_TO_FOLDER_VIA_ITEM" && hitTarget) {
                        const fHeader = document.querySelector(`#bdf-folders-container .bdf-folder-header[data-folder-id="${hitTarget.id}"]`);
                        if (fHeader) fHeader.classList.add("bdf-drop-hover");
                    } else if ((hitAction === "INSERT_BEFORE" || hitAction === "INSERT_AFTER" || hitAction === "REORDER_FOLDER_BEFORE" || hitAction === "REORDER_FOLDER_AFTER") && hitTarget && insertLineEl) {
                        const rect = hitTarget.getBoundingClientRect();
                        insertLineEl.style.display = "block";
                        insertLineEl.style.width = (rect.width - 16) + "px";
                        insertLineEl.style.left = (rect.left + 8) + "px";
                        const isBefore = (hitAction === "INSERT_BEFORE" || hitAction === "REORDER_FOLDER_BEFORE");
                        insertLineEl.style.top = (isBefore ? rect.top - 1 : rect.bottom - 1) + "px";
                    }
                }
            } catch (err) {
                api.log("drag move error:", err && err.message ? err.message : String(err));
            }
        };

        const onDragMouseUp = () => {
            if (!dragState) return;
            try {
                const wasDragging = dragState.isDragging;
                const dState = dragState;
                const target = currentDropTarget;
                const action = currentDropAction;

                removeDropVisuals();
                dragState = null;

                if (!wasDragging) return;

                setTimeout(() => { justDragged = false; }, 150);

                if ((action === "REORDER_FOLDER_BEFORE" || action === "REORDER_FOLDER_AFTER") && target) {
                    const targetFolderId = target.getAttribute("data-folder-id");
                    const fromIdx = state.folders.findIndex(f => f.id === dState.folderId);
                    if (fromIdx !== -1 && targetFolderId) {
                        const [moved] = state.folders.splice(fromIdx, 1);
                        let toIdx = state.folders.findIndex(f => f.id === targetFolderId);
                        if (toIdx !== -1) {
                            if (action === "REORDER_FOLDER_AFTER") toIdx++;
                            state.folders.splice(toIdx, 0, moved);
                            saveState();
                            reconcileFolders();
                        }
                    }
                    return;
                }

                const draggedChannelId = dState.channelId;

                if (action === "CREATE_FOLDER" && target) {
                    const targetChId = getDMChannelIdFromElement(target);
                    if (targetChId && targetChId !== draggedChannelId) {
                        state.folders.forEach(f => {
                            f.channelIds = (f.channelIds || []).filter(id => id !== draggedChannelId && id !== targetChId);
                        });
                        const newFolder = {
                            id: "dmf_" + Math.random().toString(36).slice(2, 9),
                            name: "New Folder",
                            color: "#9dbfea",
                            collapsed: false,
                            channelIds: [draggedChannelId, targetChId]
                        };
                        state.folders.unshift(newFolder);
                        saveState();
                        reconcileFolders();
                        showFolderModal(newFolder, true);
                    }
                } else if (action === "ADD_TO_FOLDER" && target) {
                    const fId = target.getAttribute("data-folder-id");
                    const folder = findFolderById(fId);
                    if (folder) {
                        state.folders.forEach(f => {
                            f.channelIds = (f.channelIds || []).filter(id => id !== draggedChannelId);
                        });
                        folder.channelIds.push(draggedChannelId);
                        saveState();
                        reconcileFolders();
                    }
                } else if (action === "ADD_TO_FOLDER_VIA_ITEM" && target) {
                    const folder = target;
                    state.folders.forEach(f => {
                        f.channelIds = (f.channelIds || []).filter(id => id !== draggedChannelId);
                    });
                    folder.channelIds.push(draggedChannelId);
                    saveState();
                    reconcileFolders();
                } else if (action === "MOVE_OUT") {
                    state.folders.forEach(f => {
                        f.channelIds = (f.channelIds || []).filter(id => id !== draggedChannelId);
                    });
                    saveState();
                    reconcileFolders();
                } else if ((action === "INSERT_BEFORE" || action === "INSERT_AFTER") && target) {
                    const targetChId = getDMChannelIdFromElement(target);
                    const folder = findFolderOfChannel(targetChId);
                    if (folder) {
                        folder.channelIds = (folder.channelIds || []).filter(id => id !== draggedChannelId);
                        const tIdx = folder.channelIds.indexOf(targetChId);
                        const insertIdx = (action === "INSERT_BEFORE") ? Math.max(0, tIdx) : tIdx + 1;
                        folder.channelIds.splice(insertIdx, 0, draggedChannelId);
                        saveState();
                        reconcileFolders();
                    }
                }
            } catch (err) {
                removeDropVisuals();
                dragState = null;
                api.log("drag drop error:", err && err.message ? err.message : String(err));
            }
        };

        const onDragClick = (e) => {
            if (!running || !justDragged) return;
            const t = e.target;
            if (t && t.closest && t.closest('#bdf-folders-container, nav[class*="privateChannels_"], nav[aria-label*="Private Channels"], nav[aria-label*="Bezpośrednie"]')) {
                e.preventDefault();
                e.stopPropagation();
            }
        };

        document.addEventListener("dragstart", onDragStart, true);
        document.addEventListener("mousedown", onDragMouseDown, true);
        document.addEventListener("mousemove", onDragMouseMove);
        document.addEventListener("mouseup", onDragMouseUp);
        document.addEventListener("click", onDragClick, true);

        // ---------- Observer Setup ----------
        function ensureObserved() {
            const ul = getDMListUl();
            if (ul && ul !== observedUl) {
                observedUl = ul;
                lastTopHeight = 0;
                lastUlChildCount = 0;
                unfiledLimit = 50;
                lastRenderSig = "";
                if (mutationObserver) mutationObserver.disconnect();
                mutationObserver = new MutationObserver(() => {
                    scheduleReconcile(160);
                });
                mutationObserver.observe(ul, { childList: true });
                reconcileFolders();
            }
            return !!ul;
        }

        if (api.dom && api.dom.observe) {
            api.dom.observe(() => {
                if (!running) return;
                ensureObserved();
            }, { throttle: 400 });
        }
        ensureObserved();

        const pollInterval = setInterval(() => {
            if (!running || document.hidden) return;
            ensureObserved();
            const ul = getDMListUl();
            if (ul && ul.parentElement) {
                const host = ul.parentElement;
                const visibleFolders = (state.folders || []).filter(f => f.channelIds && f.channelIds.length > 0);
                if (visibleFolders.length > 0) {
                    const rootContainer = host.querySelector("#bdf-folders-container");
                    if (!rootContainer || ul.nextElementSibling !== rootContainer) {
                        reconcileFolders();
                    }
                }
            }
        }, 2500);

        // ---------- Shift + Right-click: quick "Add to folder" menu (no dragging) ----------
        // Discord's normal right-click menu is left untouched; hold the chosen key to open this instead.
        let bdfMenu = null;
        const closeBdfMenu = () => { if (bdfMenu) { bdfMenu.remove(); bdfMenu = null; } };
        const mkRow = (menu, label, onClick, dotColor, checked) => {
            const it = document.createElement("div");
            it.setAttribute("style", "display:flex;align-items:center;gap:9px;padding:7px 8px;border-radius:5px;cursor:pointer");
            it.addEventListener("mouseenter", () => it.style.background = "rgba(157,191,234,.16)");
            it.addEventListener("mouseleave", () => it.style.background = "");
            if (dotColor !== undefined) { const d = document.createElement("i"); d.setAttribute("style", "width:9px;height:9px;border-radius:3px;flex:none;background:" + (dotColor || "#4e5058")); it.appendChild(d); }
            const t = document.createElement("span"); t.textContent = label; t.setAttribute("style", "flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"); it.appendChild(t);
            if (checked) { const c = document.createElement("span"); c.textContent = "✓"; c.style.color = "#9dbfea"; it.appendChild(c); }
            it.addEventListener("click", (ev) => { ev.stopPropagation(); closeBdfMenu(); onClick(); });
            menu.appendChild(it);
        };
        function openFolderMenu(chId, x, y) {
            closeBdfMenu();
            const cur = findFolderOfChannel(chId);
            const menu = document.createElement("div");
            menu.className = "bdf-ctxmenu";
            menu.setAttribute("style", "position:fixed;z-index:100001;min-width:200px;max-height:340px;overflow:auto;padding:5px;border-radius:8px;" +
                "background:#111214;border:1px solid #202020;box-shadow:0 8px 32px rgba(0,0,0,.55);font:500 13px var(--font-primary,'gg sans','Noto Sans',sans-serif);color:#dbdee1");
            const head = document.createElement("div");
            head.setAttribute("style", "padding:4px 8px 6px;font-size:10.5px;font-weight:700;letter-spacing:.04em;color:#9dbfea;text-transform:uppercase");
            head.textContent = "Add to folder";
            menu.appendChild(head);
            if (!state.folders.length) {
                const none = document.createElement("div");
                none.setAttribute("style", "padding:6px 8px;color:#949ba4;font-size:12px");
                none.textContent = "No folders yet — make one below.";
                menu.appendChild(none);
            }
            for (const f of state.folders) {
                const inHere = (f.channelIds || []).includes(chId);
                mkRow(menu, f.name, () => {
                    state.folders.forEach(x => { x.channelIds = (x.channelIds || []).filter(id => id !== chId); });
                    if (!inHere) f.channelIds.push(chId);
                    saveState(); reconcileFolders();
                }, f.color, inHere);
            }
            const sep = document.createElement("div");
            sep.setAttribute("style", "height:1px;margin:5px 4px;background:#202020");
            menu.appendChild(sep);
            mkRow(menu, "＋  New folder…", () => {
                const nf = { id: "dmf_" + Math.random().toString(36).slice(2, 9), name: "New Folder", color: "#9dbfea", collapsed: false, channelIds: [chId] };
                state.folders.forEach(x => { x.channelIds = (x.channelIds || []).filter(id => id !== chId); });
                showFolderModal(nf, true);
                state.folders.unshift(nf);
                saveState(); reconcileFolders();
            });
            if (cur) mkRow(menu, "Remove from “" + cur.name + "”", () => {
                cur.channelIds = (cur.channelIds || []).filter(id => id !== chId);
                saveState(); reconcileFolders();
            });
            document.body.appendChild(menu);
            const r = menu.getBoundingClientRect();
            menu.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)) + "px";
            menu.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) + "px";
            bdfMenu = menu;
        }
        const onFolderCtx = (e) => {
            if (!running) return;
            const key = api.settings.get("menuKey", "shift");
            const held = key === "ctrl" ? e.ctrlKey : key === "alt" ? e.altKey : e.shiftKey;
            if (!held) return;
            const li = e.target.closest && e.target.closest('.bdf-dm-item, li:has(a[href*="/channels/@me/"]), a[href*="/channels/@me/"]');
            if (!li) return;
            let chId = null;
            try { chId = getDMChannelIdFromElement(li); } catch { }
            if (!chId) { const a = li.matches && li.matches('a[href]') ? li : (li.closest && li.closest('a[href*="/channels/@me/"]')) || (li.querySelector && li.querySelector('a[href*="/channels/@me/"]')); const m = a && /\/channels\/@me\/(\d+)/.exec(a.getAttribute("href") || ""); chId = m && m[1]; }
            if (!chId || chId === "@me" || !/^\d+$/.test(String(chId))) return; // real DM channels only, not Friends
            e.preventDefault(); e.stopPropagation();
            openFolderMenu(String(chId), e.clientX, e.clientY);
        };
        document.addEventListener("contextmenu", onFolderCtx, true);
        document.addEventListener("click", closeBdfMenu, true);
        document.addEventListener("scroll", closeBdfMenu, true);
        api.cleanup(() => {
            closeBdfMenu();
            document.removeEventListener("contextmenu", onFolderCtx, true);
            document.removeEventListener("click", closeBdfMenu, true);
            document.removeEventListener("scroll", closeBdfMenu, true);
        });

        api.cleanup(() => {
            running = false;
            clearInterval(pollInterval);
            clearTimeout(reconcileTimer);
            clearTimeout(slowReconcileTimer);
            if (mutationObserver) mutationObserver.disconnect();
            document.removeEventListener("dragstart", onDragStart, true);
            document.removeEventListener("mousedown", onDragMouseDown, true);
            document.removeEventListener("mousemove", onDragMouseMove);
            document.removeEventListener("mouseup", onDragMouseUp);
            document.removeEventListener("click", onDragClick, true);
            storeCleanups.forEach(fn => { try { fn(); } catch { } });
            storeCleanups.length = 0;
            removeDropVisuals();
            document.querySelectorAll("ul.bdf-managed-ul").forEach(u => {
                u.classList.remove("bdf-managed-ul");
                u.style.removeProperty("--bdf-ul-min-h");
            });
            const rootContainer = document.querySelector("#bdf-folders-container");
            if (rootContainer) rootContainer.remove();
            const backdrop = document.querySelector(".bdf-modal-backdrop");
            if (backdrop) backdrop.remove();
        });

        api.log("DM Folders v1.1.1 started successfully!");
    },

    stop(api) {
        api.log("DM Folders stopped.");
    },

    options(api) {
        const { h, row, note, select } = api.ui;
        return [
            note("Two ways to organize DMs into folders:\n  1) Drag a DM onto a folder (or onto another DM to make a new folder).\n  2) Hold the key below and right-click a DM to pick a folder (or make a new one). Right-click a folder header to rename / recolor it."),
            select ? row("Quick “Add to folder” menu", select([["shift", "Shift + right-click"], ["ctrl", "Ctrl + right-click"], ["alt", "Alt + right-click"]], api.settings.get("menuKey", "shift"), v => api.settings.set("menuKey", v))) : null,
            note("Drag and drop folders or DMs with left click to sort, merge into folders, add or remove them. Right-click a folder header to edit name or color."),
            row("Reset all folders", (() => {
                const b = h("button", {
                    type: "button",
                    style: "padding: 6px 14px; background: #f23f42; color: #fff; border: none; border-radius: 4px; cursor: pointer; font-weight: 600;"
                }, "Clear DM Folders");
                b.addEventListener("click", () => {
                    if (confirm("Are you sure you want to remove all DM folders? Your messages will not be deleted, and DMs will return to the main list.")) {
                        api.settings.set("folders", []);
                        location.reload();
                    }
                });
                return b;
            })())
        ];
    }
});
