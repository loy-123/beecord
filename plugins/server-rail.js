// Server Rail & Folders: restyles the guild bar and server folders cleanly to match any active
// Discord / Skycord theme, with live presets, corner shape, folder glass, glow, and hover spring.
let refreshServerRail = null;

(window.Skycord || window.beecord || window.blxstncord).definePlugin({
    id: "server-rail",
    name: "Server Rail & Folders",
    description: "Theme-adaptive styling for the server list & server folders: floating dock / ImGui presets, glowing indicators, frosted folder capsules, custom roundness and accents.",
    author: "Skycord",
    version: "1.0.0",
    category: "Look",
    enabledByDefault: true,
    webpack: false,

    start(api) {
        api.log("Server Rail & Folders loaded");
        const styleEl = api.addStyle("");

        const normHex = hex => {
            let s = String(hex || "").trim();
            if (/^[0-9a-f]{6}$/i.test(s)) s = "#" + s;
            if (/^#[0-9a-f]{3}$/i.test(s)) s = "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
            return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : "#9dbfea";
        };

        const resolveAccentExpr = (mode, customHex) => {
            if (mode === "skycord") return "var(--ig-accent,var(--bc-user-accent,var(--brand-500,#9dbfea)))";
            if (mode === "custom") return normHex(customHex);
            return "var(--bc-user-accent,var(--brand-500,var(--brand-experiment,var(--ig-accent,#9dbfea))))";
        };

        const buildCss = () => {
            const preset = api.settings.get("preset", "dock");        // dock | imgui | frost | pill
            const accentMode = api.settings.get("accentMode", "theme"); // theme | skycord | custom
            const customHex = api.settings.get("customColor", "#9dbfea");
            const radius = Math.max(4, Math.min(24, Number(api.settings.get("radius", 12)) || 12));
            const folderOp = Math.max(0, Math.min(100, Number(api.settings.get("folderOpacity", 72))));
            const glow = api.settings.get("glow", true) !== false;
            const hoverAnim = api.settings.get("hoverAnim", true) !== false;
            const recolorFolders = api.settings.get("recolorFolders", true) !== false;
            const insetRail = api.settings.get("insetRail", false) === true;

            const ac = resolveAccentExpr(accentMode, customHex);
            const effRadius = preset === "imgui" ? Math.min(radius, 8) : preset === "pill" ? Math.max(radius, 22) : radius;
            const hoverRadius = preset === "imgui" ? Math.max(4, effRadius - 2) : Math.max(8, Math.round(effRadius * 0.72));
            const activeRadius = preset === "imgui" ? effRadius : Math.max(8, Math.round(effRadius * 0.68));
            const glowPx = glow ? (preset === "frost" ? 8 : 13) : 0;
            const fAlpha = Math.round(folderOp) + "%";

            const isImgui = preset === "imgui";
            const isFrost = preset === "frost";
            const borderColor = isImgui
                ? `color-mix(in srgb,${ac} 34%,var(--border-normal,var(--border-subtle,rgba(255,255,255,.14))))`
                : `color-mix(in srgb,${ac} 22%,var(--border-subtle,rgba(255,255,255,.1)))`;
            const railBg = "var(--background-base-lower,var(--background-tertiary,var(--background-secondary,#090e16)))";
            const cardBg = "var(--background-surface-high,var(--background-secondary-alt,var(--background-secondary,#111622)))";

            return `
            nav[class*="guilds_"]{
                --bsr-ac:${ac};
                --bsr-surf:${cardBg};
                --bsr-rail:${railBg};
                --bsr-bd:${borderColor};
                --bsr-r:${effRadius}px;
                --bsr-hr:${hoverRadius}px;
                --bsr-ar:${activeRadius}px;
                background:${railBg}!important;
                border-right:1px solid var(--border-subtle,rgba(255,255,255,.08))!important;
                box-shadow:inset -1px 0 0 rgba(255,255,255,.025)
            }
            ${insetRail ? `
            nav[class*="guilds_"] [class*="scroller_"]{
                margin:6px 5px 8px!important;
                padding:8px 0 10px!important;
                border-radius:${Math.min(16, effRadius + 2)}px!important;
                background:color-mix(in srgb,var(--bsr-surf) 76%,transparent)!important;
                border:1px solid var(--bsr-bd)!important;
                box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 8px 24px rgba(0,0,0,.32)!important
            }` : ""}

            /* Subtle top gradient shimmer along rail matching active theme */
            nav[class*="guilds_"] [class*="tree_"]{
                background:radial-gradient(120% 220px at 50% 0%,color-mix(in srgb,var(--bsr-ac) ${isFrost ? "7%" : "13%"},transparent),transparent 72%)
            }

            /* Server icons & action circles (keep Home cloud box completely clean & never touch pill wrappers) */
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) [class*="listItemWrapper_"] [class*="wrapper_"]:not([class*="pill_"]),
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) [class*="wrapperSimple_"],
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) [class*="childWrapper_"],
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) img[class*="icon_"],
            nav[class*="guilds_"] [class*="circleIconButton_"]{
                border-radius:var(--bsr-r)!important;
                transition:${hoverAnim ? "transform .16s cubic-bezier(.3,1.5,.5,1),border-radius .18s ease,box-shadow .18s ease,background-color .18s ease" : "border-radius .14s ease,box-shadow .14s ease"}!important
            }
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) [class*="childWrapper_"],
            nav[class*="guilds_"] [class*="circleIconButton_"]{
                background:color-mix(in srgb,var(--bsr-surf) 90%,var(--bsr-ac) 10%)!important;
                color:var(--header-primary,var(--text-default,#dbdee1))!important;
                box-shadow:inset 0 0 0 1px ${isFrost ? "rgba(255,255,255,.06)" : "var(--bsr-bd)"}!important
            }
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])):hover [class*="listItemWrapper_"] [class*="wrapper_"]:not([class*="pill_"]),
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])):hover [class*="wrapperSimple_"],
            nav[class*="guilds_"] [class*="circleIconButton_"]:hover{
                ${hoverAnim ? "transform:scale(1.07) translateY(-1px);" : ""}
                border-radius:var(--bsr-hr)!important
            }
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])):hover [class*="childWrapper_"],
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])):hover img[class*="icon_"],
            nav[class*="guilds_"] [class*="circleIconButton_"]:hover{
                border-radius:var(--bsr-hr)!important
            }
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])):hover [class*="childWrapper_"],
            nav[class*="guilds_"] [class*="circleIconButton_"]:hover{
                background:color-mix(in srgb,var(--bsr-ac) 24%,var(--bsr-surf))!important;
                color:var(--bsr-ac)!important;
                box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bsr-ac) 58%,transparent)${glow ? `,0 0 ${glowPx}px color-mix(in srgb,var(--bsr-ac) 34%,transparent)` : ""}!important
            }
            /* Selected / active guild frame */
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) [class*="selected_"] [class*="childWrapper_"],
            nav[class*="guilds_"] [class*="listItem_"]:not(:has([data-list-item-id="guildsnav___home"])) [class*="selected_"] img[class*="icon_"],
            nav[class*="guilds_"] [class*="circleIconButton_"][class*="selected_"]{
                border-radius:var(--bsr-ar)!important;
                box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--bsr-ac) 75%,transparent)${glow ? `,0 0 ${glowPx}px color-mix(in srgb,var(--bsr-ac) 42%,transparent)` : ""}!important
            }

            /* Expanded Server Folder capsule: frosted glass themed dock */
            nav[class*="guilds_"] [class*="expandedFolderBackground_"],
            nav[class*="guilds_"] [class*="folderGroupBackground_"]{
                border-radius:${Math.min(18, effRadius + 2)}px!important;
                background:linear-gradient(180deg,
                    color-mix(in srgb,var(--bsr-ac) 16%,var(--bsr-surf) ${fAlpha}),
                    color-mix(in srgb,var(--bsr-surf) ${fAlpha},transparent))!important;
                border:1px solid ${borderColor}!important;
                box-shadow:inset 0 1px 0 rgba(255,255,255,.07)${glow ? `,0 4px 16px rgba(0,0,0,.32),0 0 ${glowPx}px color-mix(in srgb,var(--bsr-ac) 12%,transparent)` : ",0 4px 14px rgba(0,0,0,.28)"}!important;
                backdrop-filter:blur(6px);
                transition:background .2s ease,border-color .2s ease,box-shadow .2s ease
            }

            /* Closed & open folder icon tiles */
            nav[class*="guilds_"] [class*="folder_"],
            nav[class*="guilds_"] [class*="folderIconWrapper_"],
            nav[class*="guilds_"] [class*="closedFolderIconWrapper_"],
            nav[class*="guilds_"] [class*="expandedFolderIconWrapper_"]{
                border-radius:var(--bsr-r)!important;
                transition:${hoverAnim ? "transform .16s cubic-bezier(.3,1.5,.5,1),border-radius .18s ease,box-shadow .18s ease,background-color .18s ease" : "border-radius .14s ease,box-shadow .14s ease"}!important
            }
            ${recolorFolders ? `
            nav[class*="guilds_"] [class*="folderIconWrapper_"],
            nav[class*="guilds_"] [class*="closedFolderIconWrapper_"],
            nav[class*="guilds_"] [class*="expandedFolderIconWrapper_"]{
                background:linear-gradient(145deg,color-mix(in srgb,var(--bsr-ac) 20%,var(--bsr-surf)),color-mix(in srgb,var(--bsr-surf) 94%,#000))!important;
                box-shadow:inset 0 0 0 1px ${borderColor},inset 0 1px 0 rgba(255,255,255,.08)!important
            }
            nav[class*="guilds_"] [class*="expandedFolderIconWrapper_"] svg,
            nav[class*="guilds_"] [class*="folder_"] svg{
                color:var(--bsr-ac)!important
            }` : `
            nav[class*="guilds_"] [class*="folderIconWrapper_"],
            nav[class*="guilds_"] [class*="closedFolderIconWrapper_"],
            nav[class*="guilds_"] [class*="expandedFolderIconWrapper_"]{
                box-shadow:inset 0 0 0 1px var(--bsr-bd),inset 0 1px 0 rgba(255,255,255,.08)!important
            }`}
            nav[class*="guilds_"] [class*="folder_"]:hover [class*="folderIconWrapper_"],
            nav[class*="guilds_"] [class*="folderHeader_"]:hover [class*="folderIconWrapper_"]{
                ${hoverAnim ? "transform:scale(1.06);" : ""}
                border-radius:var(--bsr-hr)!important;
                box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bsr-ac) 60%,transparent)${glow ? `,0 0 ${glowPx}px color-mix(in srgb,var(--bsr-ac) 34%,transparent)` : ""}!important
            }
            nav[class*="guilds_"] [class*="closedFolderIconWrapper_"] [class*="guildIcon_"]{
                border-radius:${Math.max(3, Math.round(effRadius * 0.42))}px!important
            }

            /* Glowing unread & selected indicator pills matching theme */
            nav[class*="guilds_"] [class*="pill_"] span{
                background-color:var(--bsr-ac)!important;
                border-radius:0 4px 4px 0!important;
                ${glow ? `box-shadow:0 0 ${Math.max(6, glowPx - 2)}px color-mix(in srgb,var(--bsr-ac) 75%,transparent)!important` : ""}
            }

            /* Theme-matched guild separator hairline */
            nav[class*="guilds_"] [class*="guildSeparator_"]{
                background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--bsr-ac) 32%,var(--border-subtle,rgba(255,255,255,.14))),transparent)!important;
                height:1px!important;width:30px!important
            }

            /* Harmonize number badges on server icons */
            nav[class*="guilds_"] [class*="numberBadge_"]{
                box-shadow:0 0 0 2px var(--bsr-rail),0 2px 6px rgba(0,0,0,.45)!important
            }`;
        };

        const apply = () => { styleEl.textContent = buildCss(); };
        apply();
        refreshServerRail = apply;

        api.cleanup(() => {
            refreshServerRail = null;
        });
    },

    options(api) {
        const { h, row, toggle, select, input, note } = api.ui;
        const wrap = h("div");

        const set = (k, v) => {
            api.settings.set(k, v);
            if (refreshServerRail) refreshServerRail();
        };

        const makeSlider = (min, max, step, val, unit, onChange) => {
            const box = h("div", { style: "display:flex;align-items:center;gap:10px;min-width:175px" });
            const rng = h("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(val), style: "flex:1;accent-color:var(--ig-accent,#9dbfea);cursor:pointer" });
            const lbl = h("span", { style: "min-width:36px;text-align:right;font-size:11.5px;font-variant-numeric:tabular-nums;color:var(--ig-bright,#f1f6ff)" }, val + unit);
            rng.addEventListener("input", () => {
                const n = Number(rng.value);
                lbl.textContent = n + unit;
                onChange(n);
            });
            box.append(rng, lbl);
            return box;
        };

        const draw = () => {
            const preset = api.settings.get("preset", "dock");
            const accentMode = api.settings.get("accentMode", "theme");
            const customColor = String(api.settings.get("customColor", "#9dbfea"));
            const radius = Number(api.settings.get("radius", 12)) || 12;
            const folderOp = Number(api.settings.get("folderOpacity", 72));
            const glow = api.settings.get("glow", true) !== false;
            const hoverAnim = api.settings.get("hoverAnim", true) !== false;
            const recolorFolders = api.settings.get("recolorFolders", true) !== false;
            const insetRail = api.settings.get("insetRail", false) === true;

            const customPickerRow = accentMode === "custom" ? row("Custom accent hex", (() => {
                const box = h("div", { style: "display:flex;gap:8px;align-items:center" });
                const picker = h("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(customColor) ? customColor : "#9dbfea", style: "width:36px;height:30px;padding:0;border:1px solid var(--bc-line);border-radius:6px;background:transparent;cursor:pointer" });
                const hexIn = input(customColor, v => {
                    if (/^#?[0-9a-f]{6}$/i.test(String(v).trim())) set("customColor", String(v).trim().replace(/^#?/, "#"));
                }, "#9dbfea");
                hexIn.style.width = "100px";
                picker.addEventListener("input", () => { hexIn.value = picker.value; set("customColor", picker.value); });
                box.append(picker, hexIn);
                return box;
            })()) : null;

            const resetBtn = h("button", { type: "button", class: "fc-btn", style: "margin-top:6px" }, "Reset defaults");
            resetBtn.addEventListener("click", () => {
                for (const [k, v] of [["preset", "dock"], ["accentMode", "theme"], ["customColor", "#9dbfea"], ["radius", 12], ["folderOpacity", 72], ["glow", true], ["hoverAnim", true], ["recolorFolders", true], ["insetRail", false]]) {
                    api.settings.set(k, v);
                }
                if (refreshServerRail) refreshServerRail();
                draw();
            });

            wrap.replaceChildren(
                note("Restyles Discord's left server rail and server folders using your active theme's colors and surfaces automatically."),
                row("Rail style preset", select([
                    ["dock", "Floating Dock (Recommended)"],
                    ["imgui", "ImGui Sharp Frame"],
                    ["frost", "Clean Frost"],
                    ["pill", "Soft Pill Rail"]
                ], preset, v => { set("preset", v); draw(); })),
                row("Accent source", select([
                    ["theme", "Auto (Accent Color & Active Theme)"],
                    ["skycord", "Match Skycord Accent Color"],
                    ["custom", "Custom color"]
                ], accentMode, v => { set("accentMode", v); draw(); })),
                customPickerRow,
                row("Icon & folder roundness", makeSlider(4, 24, 1, radius, "px", v => set("radius", v))),
                row("Expanded folder glass opacity", makeSlider(0, 100, 2, folderOp, "%", v => set("folderOpacity", v))),
                row("Theme accent glow on active servers & pills", toggle(glow, v => set("glow", v))),
                row("Match folder icons & tints to theme", toggle(recolorFolders, v => set("recolorFolders", v))),
                row("Smooth 240Hz hover lift animation", toggle(hoverAnim, v => set("hoverAnim", v))),
                row("Floating dock frame around server rail", toggle(insetRail, v => set("insetRail", v))),
                row("Restore default Server Rail look", resetBtn)
            );
        };

        draw();
        return [wrap];
    }
});
