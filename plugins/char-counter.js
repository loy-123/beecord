// Character Counter: live counter anchored above the top-right corner of the message box,
// styled dynamically from the active Skycord / Discord theme variables.
(window.Skycord || window.beecord || window.blxstncord).definePlugin({
    id: "char-counter",
    name: "Character Counter",
    description: "Shows a live character counter above your message box while typing (adapts to your active theme).",
    author: "Skycord",
    version: "1.1.0",
    webpack: false,

    start(api) {
        api.addStyle(`
        .bcc-pill{
            position:fixed;z-index:1000;pointer-events:none;display:none;
            padding:2px 8px;white-space:nowrap;
            border-radius:var(--radius-md,6px);
            font-family:var(--font-primary,"gg sans","Noto Sans",sans-serif);
            font-size:11px;font-weight:600;line-height:16px;font-variant-numeric:tabular-nums;
            color:var(--header-primary,var(--text-default,var(--text-normal,#dbdee1)));
            background:var(--background-surface-higher,var(--channeltextarea-background,var(--background-floating,var(--background-secondary-alt,#141414))));
            border:1px solid color-mix(in srgb,var(--brand-500,#9dbfea) 35%,var(--border-normal,var(--border-subtle,rgba(255,255,255,.14))));
            box-shadow:0 2px 8px rgba(0,0,0,.28);
            transition:color .15s,background-color .15s,border-color .15s
        }
        .bcc-pill.warn{
            color:var(--status-warning,var(--text-warning,#f4ca6c));
            border-color:color-mix(in srgb,var(--status-warning,#f4ca6c) 60%,var(--border-normal,rgba(255,255,255,.16)))
        }
        .bcc-pill.over{
            color:#fff;
            background:var(--status-danger,#da373c);
            border-color:var(--status-danger,#da373c)
        }`);

        const el = document.createElement("div");
        el.className = "bcc-pill";
        const getHost = () => document.querySelector("#app-mount .theme-dark, #app-mount .theme-light, #app-mount") || document.body;
        getHost().append(el);

        let lastN = -1;
        let lastLimit = -1;
        let lastState = "";
        let lastRight = "";
        let lastBottom = "";
        let observedAnchor = null;

        const ro = typeof ResizeObserver === "function"
            ? new ResizeObserver(() => { if (lastN > 0) position(); })
            : null;

        const observeAnchor = anchor => {
            if (!ro || observedAnchor === anchor) return;
            ro.disconnect();
            observedAnchor = anchor;
            if (anchor) ro.observe(anchor);
        };

        const getBoxAndAnchor = () => {
            const act = document.activeElement;
            const isBox = act && act.matches && act.matches('[role="textbox"]');
            const box = isBox ? act
                : (document.querySelector('[role="textbox"][data-slate-editor="true"]') || document.querySelector('[role="textbox"]'));
            if (!box) return { box: null, anchor: null };
            const anchor = (box.closest && (box.closest('[class*="channelTextArea"]') || box.closest('[class*="scrollableContainer"]'))) || box;
            return { box, anchor };
        };

        function position() {
            if (!el.isConnected) getHost().append(el);
            const { box, anchor } = getBoxAndAnchor();
            if (!box || !anchor || !anchor.isConnected) {
                el.style.display = "none";
                lastN = 0;
                observeAnchor(null);
                return false;
            }
            observeAnchor(anchor);
            const r = anchor.getBoundingClientRect();
            if (r.width < 1 || r.height < 1) {
                el.style.display = "none";
                lastN = 0;
                return false;
            }
            const right = Math.max(8, Math.round(window.innerWidth - r.right)) + "px";
            const bottom = Math.max(8, Math.round(window.innerHeight - r.top + 6)) + "px";
            if (right !== lastRight) { lastRight = right; el.style.right = right; }
            if (bottom !== lastBottom) { lastBottom = bottom; el.style.bottom = bottom; }
            return true;
        }

        const update = () => {
            if (document.hidden) return;
            const { box } = getBoxAndAnchor();
            const text = box ? (box.textContent || "").replace(/[\uFEFF\u200B\n]/g, "") : "";
            const n = text.length;
            if (!n) {
                if (lastN !== 0) {
                    lastN = 0;
                    el.style.display = "none";
                    observeAnchor(null);
                }
                return;
            }

            if (!position()) return;

            const limit = api.settings.get("limit", 2000);
            const state = n > limit ? "over" : n >= limit * 0.9 ? "warn" : "";

            if (lastN <= 0) el.style.display = "block";
            if (n !== lastN || limit !== lastLimit) {
                lastN = n;
                lastLimit = limit;
                el.textContent = n + " / " + limit;
            }
            if (state !== lastState) {
                lastState = state;
                el.classList.toggle("warn", state === "warn");
                el.classList.toggle("over", state === "over");
            }
        };

        api.on(document, "input", update, true);
        api.on(document, "keyup", update, true);
        api.on(document, "focusin", update, true);
        api.on(window, "resize", () => { if (lastN > 0) position(); });
        const t = setInterval(update, 1200);

        api.cleanup(() => {
            clearInterval(t);
            if (ro) ro.disconnect();
            el.remove();
        });
    },

    options(api) {
        return [
            api.ui.row("Nitro limit (4000 characters)",
                api.ui.toggle(api.settings.get("limit", 2000) === 4000, v => api.settings.set("limit", v ? 4000 : 2000)))
        ];
    }
});
