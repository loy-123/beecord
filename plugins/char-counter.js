// Character Counter: live counter while you type a message.
(window.Skycord || window.Skycord || window.Skycord || window.blxstncord).definePlugin({
    id: "char-counter",
    name: "Character Counter",
    description: "Shows a live character counter while you type a message (turns red above the limit).",
    author: "Skycord",
    version: "1.0.1",
    webpack: false,

    start(api) {
        const el = document.createElement("div");
        el.style.cssText = "position:fixed;right:16px;bottom:76px;z-index:1000;padding:2px 10px;border-radius:10px;" +
            "font:600 12px sans-serif;color:#fff;background:rgba(0,0,0,.65);pointer-events:none;display:none";
        document.body.append(el);
        api.cleanup(() => el.remove());

        let lastN = -1, lastBg = "";
        const update = () => {
            if (document.hidden) return;
            const act = document.activeElement;
            const isBox = act && act.matches && act.matches('[role="textbox"]');
            if (!isBox && lastN === 0) return;
            const box = isBox ? act
                : (document.querySelector('[role="textbox"][data-slate-editor="true"]') || document.querySelector('[role="textbox"]'));
            const text = box ? (box.textContent || "").replace(/[\uFEFF\u200B\n]/g, "") : "";
            const n = text.length;
            const limit = api.settings.get("limit", 2000);
            const bg = n > limit ? "#da373c" : "rgba(0,0,0,.65)";
            if (!n) {
                if (lastN !== 0) { lastN = 0; el.style.display = "none"; }
                return;
            }
            if (lastN <= 0) el.style.display = "block";
            if (n !== lastN) { lastN = n; el.textContent = n + " / " + limit; }
            if (bg !== lastBg) { lastBg = bg; el.style.background = bg; }
        };
        api.on(document, "input", update, true);
        api.on(document, "focusin", update, true);
        const t = setInterval(update, 1200);
        api.cleanup(() => clearInterval(t));
    },

    options(api) {
        return [
            api.ui.row("Nitro limit (4000 characters)",
                api.ui.toggle(api.settings.get("limit", 2000) === 4000, v => api.settings.set("limit", v ? 4000 : 2000)))
        ];
    }
});
