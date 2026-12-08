// Custom Profile: claim a unique client-sided Skycord username (@handle) and showcase any official
// Discord badges (Bug Hunter, Staff, Partner, HypeSquad, Nitro Boosters, Quests, etc.) synced via
// Skycord's shared server registry so all Skycord users see your profile changes and rank everywhere.
let refreshCustomProfile = null;
let bcpCreateEditor = null;
let bcpBridgeBound = false;
const bcpSavePending = new Map();
const bcpCheckPending = new Map();

(window.Skycord || window.beecord || window.blxstncord).definePlugin({
    id: "custom-profile",
    name: "Custom Profile",
    description: "Claim a unique client-sided Skycord username (no duplicates) & equip all Discord badges (Staff, Bug Hunter, HypeSquad, Boosters, etc.), synced for all Skycord users.",
    author: "Skycord",
    version: "1.0.0",
    category: "Look",
    enabledByDefault: true,
    webpack: true,

    start(api) {
        const { h } = api.ui;
        api.log("Custom Profile loaded");

        const SNOW = /^\d{17,20}$/;
        const HANDLE_RE = /^[a-zA-Z0-9_.]{2,24}$/;
        const SELF_CACHE_KEY = "skycord_custom_profile_self";

        const BADGES = [
            { id: "staff", name: "Discord Staff", svg: '<svg viewBox="0 0 24 24"><path fill="#5865f2" d="M12 2 4 5.5v6.4c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9V5.5L12 2z"/><path fill="#fff" d="M15.7 9.6a3 3 0 0 1-3.9 2.9l-3.2 3.2a1.1 1.1 0 1 1-1.6-1.6l3.2-3.2a3 3 0 0 1 2.9-3.9l1.1 1.1-1.4 1.4.8.8 1.4-1.4.7.7z"/></svg>' },
            { id: "partner", name: "Partnered Server Owner", svg: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="5" fill="#5865f2"/><path fill="#fff" d="M8.5 9a3 3 0 0 0 0 6c1.5 0 2.6-1 3.5-2.2.9 1.2 2 2.2 3.5 2.2a3 3 0 0 0 0-6c-1.5 0-2.6 1-3.5 2.2C11.1 10 10 9 8.5 9zm0 4.3a1.3 1.3 0 1 1 0-2.6c.8 0 1.4.6 2 1.3-.6.7-1.2 1.3-2 1.3zm7 0c-.8 0-1.4-.6-2-1.3.6-.7 1.2-1.3 2-1.3a1.3 1.3 0 1 1 0 2.6z"/></svg>' },
            { id: "certified_moderator", name: "Moderator Programs Alumni", svg: '<svg viewBox="0 0 24 24"><path fill="#5865f2" d="M12 2 4.5 5.2v6c0 4.9 3.2 9.3 7.5 10.6 4.3-1.3 7.5-5.7 7.5-10.6v-6L12 2z"/><path fill="#57f287" d="M12 5.2 7 7.4v3.8c0 3.4 2.1 6.4 5 7.4 2.9-1 5-4 5-7.4V7.4l-5-2.2z"/><circle cx="12" cy="11.5" r="2.2" fill="#fff"/></svg>' },
            { id: "hypesquad_events", name: "HypeSquad Events", svg: '<svg viewBox="0 0 24 24"><path fill="#f0b232" d="M12 2.5 15.5 8l5.5 1.2-3.8 4.4.6 5.9L12 17.2 6.2 19.5l.6-5.9L3 9.2 8.5 8 12 2.5z"/><circle cx="12" cy="11.5" r="2.4" fill="#fff"/></svg>' },
            { id: "hypesquad_bravery", name: "HypeSquad Bravery", svg: '<svg viewBox="0 0 24 24"><path fill="#9c84ef" d="M12 2.5 4.5 6.8v7.6L12 21.5l7.5-7.1V6.8L12 2.5z"/><path fill="#fff" d="M12 6.5 16.5 9.2v4.8L12 17.2 7.5 14V9.2L12 6.5zm0 2.3-2.5 1.5v2.4l2.5 1.7 2.5-1.7v-2.4L12 8.8z"/></svg>' },
            { id: "hypesquad_brilliance", name: "HypeSquad Brilliance", svg: '<svg viewBox="0 0 24 24"><path fill="#f47b67" d="M12 2.5 4.5 6.8v7.6L12 21.5l7.5-7.1V6.8L12 2.5z"/><path fill="#fff" d="M12 6.8 15.8 12 12 17.2 8.2 12 12 6.8z"/></svg>' },
            { id: "hypesquad_balance", name: "HypeSquad Balance", svg: '<svg viewBox="0 0 24 24"><path fill="#45ddc0" d="M12 2.5 4.5 6.8v7.6L12 21.5l7.5-7.1V6.8L12 2.5z"/><path fill="#fff" d="M8 9h8v2H8zm1.5 4h5v2h-5z"/></svg>' },
            { id: "bug_hunter_1", name: "Bug Hunter", svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#23a55a" opacity=".2"/><path fill="#3ba55c" d="M14 6.1V4h-4v2.1a5.5 5.5 0 0 0-3.4 4.4H4v2h2.5v1.5H4v2h2.9a5.5 5.5 0 0 0 10.2 0H20v-2h-2.5v-1.5H20v-2h-2.6A5.5 5.5 0 0 0 14 6.1zM12 17a3.5 3.5 0 0 1-3.5-3.5v-2a3.5 3.5 0 0 1 7 0v2A3.5 3.5 0 0 1 12 17z"/></svg>' },
            { id: "bug_hunter_2", name: "Bug Hunter Level 2 (Gold)", svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#faa61a" opacity=".22"/><path fill="#faa61a" d="M14 6.1V4h-4v2.1a5.5 5.5 0 0 0-3.4 4.4H4v2h2.5v1.5H4v2h2.9a5.5 5.5 0 0 0 10.2 0H20v-2h-2.5v-1.5H20v-2h-2.6A5.5 5.5 0 0 0 14 6.1zM12 17a3.5 3.5 0 0 1-3.5-3.5v-2a3.5 3.5 0 0 1 7 0v2A3.5 3.5 0 0 1 12 17z"/><circle cx="12" cy="12.5" r="1.4" fill="#fff"/></svg>' },
            { id: "active_developer", name: "Active Developer", svg: '<svg viewBox="0 0 24 24"><path fill="#23a55a" d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5z"/><path fill="#fff" d="M12 6.8 8.3 12l3.7 5.2 3.7-5.2L12 6.8zm0 2.9 1.6 2.3L12 14.3 10.4 12 12 9.7z"/></svg>' },
            { id: "early_developer", name: "Early Verified Bot Developer", svg: '<svg viewBox="0 0 24 24"><rect x="2.5" y="3.5" width="19" height="17" rx="5" fill="#5865f2"/><path fill="#fff" d="M9.2 8.7 5.6 12l3.6 3.3-1.2 1.3L3.1 12 8 7.4l1.2 1.3zm5.6 0L18.4 12l-3.6 3.3 1.2 1.3L20.9 12 16 7.4l-1.2 1.3zm-1.6-1.5-2.9 9.6-1.5-.4 2.9-9.6 1.5.4z"/></svg>' },
            { id: "early_supporter", name: "Early Supporter", svg: '<svg viewBox="0 0 24 24"><path fill="#7289da" d="M7.5 4h9L21 9.5 12 20.5 3 9.5 7.5 4z"/><path fill="#b9c6ff" d="M12 4h4.5L21 9.5H12V4zM3 9.5h9l0 11L3 9.5z"/></svg>' },
            { id: "nitro", name: "Discord Nitro", svg: '<svg viewBox="0 0 24 24"><circle cx="13.5" cy="12" r="7.2" fill="#5865f2"/><circle cx="13.5" cy="12" r="4.1" fill="#ff73fa"/><path fill="#fff" d="M2.5 9h8v2h-8zm2 3.5h6v1.8h-6zm-1.5 3h5.5v1.6H3z"/></svg>' },
            { id: "boost_1", name: "Server Boosting (1 Month)", svg: '<svg viewBox="0 0 24 24"><path fill="#f47fff" d="M12 3 18.5 9.5v5L12 21 5.5 14.5v-5L12 3z"/><path fill="#ffd6ff" d="M12 6.8 15.2 10v4L12 17.2 8.8 14v-4L12 6.8z"/></svg>' },
            { id: "boost_2", name: "Server Boosting (2 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#ec6ff8" d="M12 2.5 19.2 8.5v7L12 21.5 4.8 15.5v-7L12 2.5z"/><path fill="#fff" opacity=".8" d="M12 6.5 15.8 10v4L12 17.5 8.2 14v-4L12 6.5z"/></svg>' },
            { id: "boost_3", name: "Server Boosting (3 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#e85df2" d="M12 2.5 20 8l-2.5 11.5h-11L4 8l8-5.5z"/><path fill="#ffd6ff" d="M12 6.5 16 10l-1.3 6h-5.4L8 10l4-3.5z"/></svg>' },
            { id: "boost_6", name: "Server Boosting (6 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#df4fe6" d="M12 2 19.5 7 21 15l-9 7-9-7L4.5 7 12 2z"/><path fill="#ffe0ff" d="M12 6.5 16.2 10l-1.5 6.2H9.3L7.8 10 12 6.5z"/></svg>' },
            { id: "boost_9", name: "Server Boosting (9 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#d645da" d="M12 2 20 6.5v11L12 22l-8-4.5v-11L12 2z"/><path fill="#fff" opacity=".85" d="M12 6 16.5 10l-1.8 6.5H9.3L7.5 10 12 6z"/></svg>' },
            { id: "boost_12", name: "Server Boosting (12 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#eb459e" d="M12 2 20.5 7v10L12 22 3.5 17V7L12 2z"/><path fill="#ffd1ea" d="m12 5.8 5 4.2-2 7H9l-2-7 5-4.2z"/><circle cx="12" cy="12" r="2" fill="#fff"/></svg>' },
            { id: "boost_15", name: "Server Boosting (15 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#ff4d9e" d="M12 2 19 5.5 22 12l-3 6.5L12 22l-7-3.5L2 12l3-6.5L12 2z"/><path fill="#ffe4f2" d="M12 6 17 11l-5 7-5-7 5-5z"/></svg>' },
            { id: "boost_18", name: "Server Boosting (18 Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#ff4088" d="M12 2 20.5 6.5 21 15l-9 7-9-7 .5-8.5L12 2z"/><path fill="#fff" opacity=".9" d="M12 5.8 16.5 11l-4.5 6.2L7.5 11 12 5.8z"/></svg>' },
            { id: "boost_24", name: "Server Boosting (24+ Months)", svg: '<svg viewBox="0 0 24 24"><path fill="#ff73fa" d="M12 1.8 20.5 6l1 9.5L12 22.2 2.5 15.5l1-9.5L12 1.8z"/><path fill="#ff9ef7" d="M12 5.2 17.2 10l-1.5 7H8.3l-1.5-7L12 5.2z"/><path fill="#fff" d="M12 8.2 14.3 12 12 15.8 9.7 12 12 8.2z"/></svg>' },
            { id: "pomelo", name: "Originally known as", svg: '<svg viewBox="0 0 24 24"><rect x="2.5" y="3.5" width="19" height="17" rx="5" fill="#23a55a"/><path fill="#fff" d="M9.6 7.5h1.6l-.5 2.7h2.4l.5-2.7h1.6l-.5 2.7h2.1v1.5h-2.4l-.4 2h2.2v1.5h-2.5l-.5 2.8h-1.6l.5-2.8H9.8l-.5 2.8H7.7l.5-2.8H6.1v-1.5h2.4l.4-2H6.7v-1.5h2.5l.4-2.7zm.9 4.2-.4 2h2.4l.4-2h-2.4z"/></svg>' },
            { id: "quest", name: "Completed a Quest", svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#5865f2"/><path fill="#f4ca6c" d="m12 5.2 2 4.5 4.8.5-3.6 3.3 1 4.8L12 15.8l-4.2 2.5 1-4.8-3.6-3.3 4.8-.5 2-4.5z"/></svg>' },
            { id: "orb", name: "Discord Orbs Apprentice", svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#312b52"/><circle cx="12" cy="12" r="6" fill="#b69cf0"/><circle cx="10.2" cy="10.2" r="2" fill="#fff" opacity=".85"/></svg>' }
        ];
        const BADGE_MAP = new Map(BADGES.map(b => [b.id, b]));
        const BADGE_SRC = new Map(BADGES.map(b => [b.id, "data:image/svg+xml;charset=utf-8," + encodeURIComponent(b.svg)]));

        api.addStyle(`
        .bcp-badges-row{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0 2px;padding:3px 6px;border-radius:8px;
            background:var(--background-surface-high,rgba(255,255,255,.04));border:1px solid var(--border-subtle,rgba(255,255,255,.07))}
        .bcp-badge-item{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;cursor:default}
        .bcp-badge-item img{width:18px;height:18px;object-fit:contain;display:block;pointer-events:none}
        .bcp-ed-card{margin:12px 0;padding:14px 16px;border-radius:10px;
            background:var(--background-surface-high,var(--background-secondary-alt,#111622));
            border:1px solid color-mix(in srgb,var(--bc-user-accent,var(--brand-500,#9dbfea)) 26%,var(--border-subtle,rgba(255,255,255,.1)));
            color:var(--text-default,var(--text-normal,#dbdee1));font-family:var(--font-primary,"gg sans",sans-serif)}
        .bcp-ed-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap}
        .bcp-ed-title{font-size:13px;font-weight:700;color:var(--header-primary,#f1f6ff);display:flex;align-items:center;gap:8px}
        .bcp-ed-tag{font-size:10px;font-weight:700;padding:2px 6px;border-radius:5px;letter-spacing:.04em;text-transform:uppercase;
            color:var(--bc-user-accent,var(--brand-500,#9dbfea));background:color-mix(in srgb,var(--bc-user-accent,var(--brand-500,#9dbfea)) 16%,transparent)}
        .bcp-ed-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(36px,1fr));gap:6px;margin:8px 0 4px}
        .bcp-ed-b{position:relative;height:36px;border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;
            background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);transition:transform .12s,border-color .14s,background .14s}
        .bcp-ed-b:hover{transform:translateY(-1px);background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.2)}
        .bcp-ed-b.on{background:color-mix(in srgb,var(--bc-user-accent,var(--brand-500,#9dbfea)) 22%,transparent);
            border-color:var(--bc-user-accent,var(--brand-500,#9dbfea));box-shadow:0 0 10px color-mix(in srgb,var(--bc-user-accent,var(--brand-500,#9dbfea)) 28%,transparent)}
        .bcp-ed-b img{width:20px;height:20px;display:block;pointer-events:none}
        .bcp-ed-in-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}
        .bcp-ed-in{flex:1;min-width:160px;height:34px;padding:0 10px;border-radius:8px;outline:none;font:600 13px var(--font-primary,sans-serif);
            color:var(--header-primary,#fff);background:var(--input-background,rgba(0,0,0,.3));border:1px solid var(--border-normal,rgba(255,255,255,.14))}
        .bcp-ed-in:focus{border-color:var(--bc-user-accent,var(--brand-500,#9dbfea))}
        .bcp-ed-btn{height:32px;padding:0 12px;border-radius:8px;border:none;cursor:pointer;font:700 12px var(--font-primary,sans-serif);
            color:#fff;background:var(--bc-user-accent,var(--brand-500,#5865f2));transition:filter .14s,transform .1s}
        .bcp-ed-btn:hover{filter:brightness(1.1)}
        .bcp-ed-btn:active{transform:scale(.97)}
        .bcp-ed-btn.ghost{background:rgba(255,255,255,.07);color:var(--text-default,#dbdee1)}
        .bcp-ed-status{font-size:11.5px;min-height:16px;margin-top:4px;color:var(--text-muted,#949ba4)}
        .bcp-ed-status.ok{color:var(--status-positive,#67d691)}
        .bcp-ed-status.bad{color:var(--status-danger,#f0757c)}
        `);

        // ---------- user identity & profile lookup ----------
        let cachedSelfId = null;
        const myId = () => {
            if (cachedSelfId) return cachedSelfId;
            try {
                const US = api.stores.get("UserStore");
                const u = US && US.getCurrentUser && US.getCurrentUser();
                if (u && SNOW.test(String(u.id))) { cachedSelfId = String(u.id); return cachedSelfId; }
            } catch { }
            try {
                const v = localStorage.getItem("user_id_cache");
                if (v) { const s = String(JSON.parse(v)); if (SNOW.test(s)) { cachedSelfId = s; return s; } }
            } catch { }
            try {
                const raw = localStorage.getItem("token");
                if (raw) {
                    const tok = JSON.parse(raw);
                    const id = atob(String(tok).split(".")[0].replace(/-/g, "+").replace(/_/g, "/"));
                    if (SNOW.test(id)) { cachedSelfId = id; return id; }
                }
            } catch { }
            return null;
        };

        const fiberOf = el => { try { for (const k of Object.keys(el)) if (k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")) return el[k]; } catch { } return null; };
        const ownerId = el => {
            try {
                let f = fiberOf(el);
                for (let i = 0; f && i < 65; i++, f = f.return) {
                    const p = f.memoizedProps;
                    if (!p || typeof p !== "object") continue;
                    for (const x of [p.user && p.user.id, p.currentUser && p.currentUser.id, p.recipient && p.recipient.id,
                                     p.userId, p.user_id, p.profileUser && p.profileUser.id, p.targetUser && p.targetUser.id,
                                     p.member && p.member.userId, p.profile && p.profile.userId, p.displayProfile && p.displayProfile.userId]) {
                        if (typeof x === "string" && SNOW.test(x)) return x;
                    }
                    if (p.channel && Array.isArray(p.channel.rawRecipients) && p.channel.rawRecipients.length === 1 && SNOW.test(String(p.channel.rawRecipients[0].id))) {
                        return String(p.channel.rawRecipients[0].id);
                    }
                }
                if (el.closest && el.closest('[class*="accountProfilePopout"], [class*="accountProfileCard"], [class*="profileCustomization"]')) return myId();
            } catch { }
            return null;
        };

        let MS = null, SC = null;
        const msgAuthorId = el => {
            try {
                const row = el.closest && el.closest('[id^="chat-messages-"]');
                if (!row) return null;
                const m = /chat-messages-(?:(\d+)-)?(\d+)/.exec(row.id);
                if (!m) return null;
                MS = MS || api.stores.get("MessageStore");
                SC = SC || api.stores.get("SelectedChannelStore");
                const cid = m[1] || (SC && SC.getChannelId && SC.getChannelId());
                const msg = MS && MS.getMessage && MS.getMessage(cid, m[2]);
                return (msg && msg.author && msg.author.id) ? String(msg.author.id) : null;
            } catch { return null; }
        };

        const readLocalSelf = () => {
            try {
                const raw = localStorage.getItem(SELF_CACHE_KEY);
                const d = raw ? JSON.parse(raw) : null;
                return d && typeof d === "object" ? { handle: String(d.handle || ""), badges: Array.isArray(d.badges) ? d.badges : [] } : { handle: "", badges: [] };
            } catch { return { handle: "", badges: [] }; }
        };
        const writeLocalSelf = prof => {
            try { localStorage.setItem(SELF_CACHE_KEY, JSON.stringify({ handle: prof.handle || "", badges: prof.badges || [] })); } catch { }
        };

        const getAllProfiles = () => {
            const reg = (window.__beecordRanks && window.__beecordRanks.customProfiles) || {};
            const me = myId();
            const out = Object.assign({}, reg);
            const loc = readLocalSelf();
            if (me && !out[me] && (loc.handle || loc.badges.length)) out[me] = loc;
            return out;
        };

        const findLocalOwner = (handle, exceptId) => {
            const low = String(handle || "").trim().toLowerCase();
            if (!low) return null;
            for (const [id, p] of Object.entries(getAllProfiles())) {
                if (id !== exceptId && p && String(p.handle || "").toLowerCase() === low) return id;
            }
            return null;
        };

        // ---------- IPC worker bridge ----------
        if (!bcpBridgeBound) {
            bcpBridgeBound = true;
            window.addEventListener("beecord-profile-save-res", e => {
                const d = e.detail || {};
                const fn = d.reqId && bcpSavePending.get(d.reqId);
                if (fn) { bcpSavePending.delete(d.reqId); fn(d); }
            });
            window.addEventListener("beecord-handle-check-res", e => {
                const d = e.detail || {};
                const fn = d.reqId && bcpCheckPending.get(d.reqId);
                if (fn) { bcpCheckPending.delete(d.reqId); fn(d); }
            });
        }

        const saveRemoteProfile = (handle, badges) => new Promise(resolve => {
            const uid = myId();
            if (!uid) { resolve({ ok: false, error: "Log into Discord first" }); return; }
            const cleanHandle = String(handle || "").trim().replace(/^@+/, "");
            const cleanBadges = [...new Set((badges || []).filter(b => BADGE_MAP.has(b)))];
            if (cleanHandle && (!HANDLE_RE.test(cleanHandle) || cleanHandle.includes(".."))) {
                resolve({ ok: false, error: "Username must be 2–24 chars (a-z, 0-9, _, .)" });
                return;
            }
            if (cleanHandle && findLocalOwner(cleanHandle, uid)) {
                resolve({ ok: false, error: 'Username "' + cleanHandle + '" is already taken.' });
                return;
            }
            const reqId = "ps_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
            const timer = setTimeout(() => {
                if (bcpSavePending.has(reqId)) { bcpSavePending.delete(reqId); resolve({ ok: false, status: 0, error: "Server timeout (saved locally)" }); }
            }, 6000);
            bcpSavePending.set(reqId, res => { clearTimeout(timer); resolve(res); });
            console.log("[beecord] cmd:bc:profile-save:" + JSON.stringify({ reqId, userId: uid, handle: cleanHandle, badges: cleanBadges }));
        });

        const checkRemoteHandle = handle => new Promise(resolve => {
            const uid = myId() || "";
            const reqId = "hc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
            const timer = setTimeout(() => {
                if (bcpCheckPending.has(reqId)) { bcpCheckPending.delete(reqId); resolve({ ok: false, available: !findLocalOwner(handle, uid) }); }
            }, 4000);
            bcpCheckPending.set(reqId, res => { clearTimeout(timer); resolve(res); });
            console.log("[beecord] cmd:bc:handle-check:" + JSON.stringify({ reqId, handle, userId: uid }));
        });

        // ---------- safe DOM text + badge rendering ----------
        const setSafeText = (el, nextText) => {
            let txtNode = null;
            for (const c of el.childNodes) {
                if (c.nodeType === 3 && c.nodeValue.trim().length) { txtNode = c; break; }
            }
            if (!txtNode) {
                if (el.children.length === 0) {
                    if (el.dataset.bcpOrig === undefined) el.dataset.bcpOrig = el.textContent;
                    if (el.textContent !== nextText) el.textContent = nextText;
                }
                return;
            }
            if (el.dataset.bcpOrig === undefined) el.dataset.bcpOrig = txtNode.nodeValue;
            if (txtNode.nodeValue !== nextText) txtNode.nodeValue = nextText;
        };

        const restoreSafeText = el => {
            if (el.dataset.bcpOrig === undefined) return;
            const orig = el.dataset.bcpOrig;
            delete el.dataset.bcpOrig;
            let txtNode = null;
            for (const c of el.childNodes) {
                if (c.nodeType === 3) { txtNode = c; break; }
            }
            if (txtNode) { if (txtNode.nodeValue !== orig) txtNode.nodeValue = orig; }
            else if (el.children.length === 0) el.textContent = orig;
        };

        const buildBadgeEl = (row, id) => {
            const info = BADGE_MAP.get(id);
            if (!info) return null;
            const tpl = [...row.children].find(c => !c.hasAttribute("data-bcp-badge") && !c.hasAttribute("data-bee") && c.querySelector && (c.matches("img") || c.querySelector("img")));
            let el, img;
            if (tpl) {
                el = tpl.cloneNode(true);
                el.removeAttribute("href");
                el.removeAttribute("id");
                el.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
                img = el.matches("img") ? el : el.querySelector("img");
                img.removeAttribute("srcset");
            } else {
                el = h("div", { class: "bcp-badge-item" });
                img = document.createElement("img");
                el.append(img);
            }
            img.src = BADGE_SRC.get(id) || "";
            img.alt = info.name;
            img.draggable = false;
            img.style.objectFit = "contain";
            img.setAttribute("aria-label", info.name);
            el.setAttribute("data-bcp-badge", id);
            el.setAttribute("title", info.name);
            el.setAttribute("aria-label", info.name);
            el.style.cursor = "default";
            return el;
        };

        const PROF_SEL = '[class*="accountProfilePopout"], [class*="accountProfileCard"], [class*="userPopoutOuter"], [class*="userPopoutInner"], [class*="userProfileOuter"], [class*="userProfileModalOuter"], [class*="profilePanel"], [class*="profileCard"], [class*="profileCustomization"]';
        const ROW_SEL = '[class*="profileBadges"], [class*="userBadges"], [class*="badgeList"], [aria-label="User Badges"], [aria-label="Badges"]';

        const ensureProfileBadgeRow = (prof, wantBadges) => {
            let row = prof.querySelector(ROW_SEL);
            if (!row && wantBadges.length) {
                row = prof.querySelector(".bcp-badges-row");
                if (!row) {
                    const anchor = prof.querySelector('[class*="userText_"], [class*="userInfo_"], [class*="headerTop_"]')
                        || prof.querySelector('[class*="userTag_"], [class*="nickname_"]')?.parentElement;
                    if (anchor) {
                        row = h("div", { class: "bcp-badges-row" });
                        anchor.append(row);
                    }
                }
            }
            if (!row) return;
            const sig = wantBadges.join(",");
            if (row.getAttribute("data-bcp-sig") === sig) return;
            row.setAttribute("data-bcp-sig", sig);
            for (const old of row.querySelectorAll("[data-bcp-badge]")) old.remove();
            for (const id of wantBadges) {
                const node = buildBadgeEl(row, id);
                if (node) row.append(node);
            }
            if (row.classList.contains("bcp-badges-row") && !row.children.length) row.remove();
        };

        // ---------- shared live profile editor (reused in Discord Profiles tab & Skycord settings) ----------
        bcpCreateEditor = () => {
            const loc = readLocalSelf();
            let draftBadges = loc.badges.slice();
            let draftHandle = loc.handle || "";
            const me = myId();
            const liveMe = me && getAllProfiles()[me];
            if (liveMe) {
                draftHandle = liveMe.handle || draftHandle;
                if (Array.isArray(liveMe.badges) && liveMe.badges.length) draftBadges = liveMe.badges.slice();
            }

            const card = h("div", { class: "bcp-ed-card" });
            const status = h("div", { class: "bcp-ed-status" }, "Claim a unique @username and pick any badges below. Visible to all Skycord users.");
            const setStatus = (msg, cls) => {
                status.textContent = msg;
                status.className = "bcp-ed-status" + (cls ? " " + cls : "");
            };

            const handleIn = h("input", { class: "bcp-ed-in", type: "text", maxlength: "24", placeholder: "Claim unique @username (e.g. richie)", value: draftHandle });
            handleIn.addEventListener("keydown", e => e.stopPropagation());

            let checkSeq = 0;
            let checkTimer = 0;
            handleIn.addEventListener("input", () => {
                draftHandle = handleIn.value.trim().replace(/^@+/, "");
                clearTimeout(checkTimer);
                if (!draftHandle) { setStatus("Username cleared (will show your Discord name).", ""); return; }
                if (!HANDLE_RE.test(draftHandle) || draftHandle.includes("..")) {
                    setStatus("Use 2–24 chars: letters, numbers, _ or .", "bad");
                    return;
                }
                if (findLocalOwner(draftHandle, myId())) {
                    setStatus('Already claimed: "' + draftHandle + '" is taken.', "bad");
                    return;
                }
                setStatus("Checking availability...", "");
                const seq = ++checkSeq;
                checkTimer = setTimeout(async () => {
                    const res = await checkRemoteHandle(draftHandle);
                    if (seq !== checkSeq) return;
                    if (res.status === 404) setStatus("Local check OK (deploy server/ranks-worker.js for global lock).", "");
                    else if (res.available) setStatus('"' + draftHandle + '" is available!', "ok");
                    else setStatus('Already taken: "' + draftHandle + '" belongs to another Skycord user.', "bad");
                }, 280);
            });

            const grid = h("div", { class: "bcp-ed-grid" });
            const renderGrid = () => {
                grid.replaceChildren(...BADGES.map(b => {
                    const active = draftBadges.includes(b.id);
                    const btn = h("button", { type: "button", class: "bcp-ed-b" + (active ? " on" : ""), title: b.name });
                    const img = document.createElement("img");
                    img.src = BADGE_SRC.get(b.id);
                    img.alt = b.name;
                    btn.append(img);
                    btn.addEventListener("click", () => {
                        const idx = draftBadges.indexOf(b.id);
                        if (idx >= 0) draftBadges.splice(idx, 1);
                        else draftBadges.push(b.id);
                        renderGrid();
                    });
                    return btn;
                }));
            };
            renderGrid();

            const saveBtn = h("button", { type: "button", class: "bcp-ed-btn" }, "Save & Apply");
            saveBtn.addEventListener("click", async () => {
                const clean = handleIn.value.trim().replace(/^@+/, "");
                if (clean && (!HANDLE_RE.test(clean) || clean.includes(".."))) {
                    setStatus("Invalid username format.", "bad");
                    return;
                }
                saveBtn.disabled = true;
                saveBtn.textContent = "Saving...";
                const res = await saveRemoteProfile(clean, draftBadges);
                saveBtn.disabled = false;
                saveBtn.textContent = "Save & Apply";

                if (res.ok) {
                    writeLocalSelf({ handle: clean, badges: draftBadges });
                    setStatus("Saved & synced for all Skycord users!", "ok");
                    scan();
                } else if (res.status === 404) {
                    writeLocalSelf({ handle: clean, badges: draftBadges });
                    const uid = myId();
                    if (uid) {
                        window.__beecordRanks = Object.assign({}, window.__beecordRanks);
                        window.__beecordRanks.customProfiles = Object.assign({}, window.__beecordRanks.customProfiles, { [uid]: { handle: clean, badges: draftBadges.slice() } });
                        window.dispatchEvent(new CustomEvent("beecord-ranks"));
                    }
                    setStatus("Applied locally. Redeploy server/ranks-worker.js in Cloudflare so all Skycord users see it!", "");
                    scan();
                } else {
                    setStatus(res.error || "Could not save profile.", "bad");
                }
            });

            const clearBtn = h("button", { type: "button", class: "bcp-ed-btn ghost" }, "Clear Badges");
            clearBtn.addEventListener("click", () => { draftBadges = []; renderGrid(); });

            const allBtn = h("button", { type: "button", class: "bcp-ed-btn ghost" }, "Select All");
            allBtn.addEventListener("click", () => { draftBadges = BADGES.map(b => b.id); renderGrid(); });

            card.append(
                h("div", { class: "bcp-ed-head" },
                    h("div", { class: "bcp-ed-title" }, "Skycord Profile", h("span", { class: "bcp-ed-tag" }, "Client-Sided")),
                    h("div", { style: "display:flex;gap:6px" }, allBtn, clearBtn)
                ),
                h("div", { class: "bcp-ed-in-row" }, handleIn, saveBtn),
                status,
                grid
            );
            return card;
        };

        const ensureProfileSettingsEditor = () => {
            const target = document.querySelector('[class*="profileCustomization_"], [class*="userProfileSettings_"], [class*="customizationSection_"]');
            const host = (target && target.parentElement) || document.querySelector('[class*="accountProfileCard_"]')?.parentElement;
            if (!host || host.querySelector(".bcp-ed-card")) return;
            host.append(bcpCreateEditor());
        };

        // ---------- DOM scanner ----------
        const scan = () => {
            if (document.hidden) return;
            const profiles = getAllProfiles();
            const replaceChat = api.settings.get("replaceChatNames", true) !== false;

            const profs = [...document.querySelectorAll(PROF_SEL)];
            const innerProfs = profs.filter(p => !profs.some(o => o !== p && p.contains(o)));
            for (const prof of innerProfs) {
                const uid = ownerId(prof);
                const p = uid && profiles[uid];
                ensureProfileBadgeRow(prof, (p && Array.isArray(p.badges)) ? p.badges : []);

                for (const t of prof.querySelectorAll('[class*="userTagUsername_"], [class*="userTagNoNickname_"]')) {
                    if (p && p.handle) {
                        const raw = t.dataset.bcpOrig !== undefined ? t.dataset.bcpOrig : t.textContent;
                        setSafeText(t, (raw.startsWith("@") ? "@" : "") + p.handle);
                    } else {
                        restoreSafeText(t);
                    }
                }
                for (const n of prof.querySelectorAll('[class*="nickname_"], [class*="displayName_"]')) {
                    if (replaceChat && p && p.handle) setSafeText(n, p.handle);
                    else restoreSafeText(n);
                }
            }

            for (const el of document.querySelectorAll('[id^="chat-messages-"] [class*="username_"]')) {
                const aid = replaceChat ? msgAuthorId(el) : null;
                const p = aid && profiles[aid];
                if (p && p.handle) setSafeText(el, p.handle);
                else restoreSafeText(el);
            }
            for (const row of document.querySelectorAll('[class*="privateChannels_"] [class*="channel_"]')) {
                const nameEl = row.querySelector('[class*="name_"] [class*="overflow_"], [class*="name_"]');
                if (!nameEl) continue;
                const uid = replaceChat ? ownerId(row) : null;
                const p = uid && profiles[uid];
                if (p && p.handle) setSafeText(nameEl, p.handle);
                else restoreSafeText(nameEl);
            }

            ensureProfileSettingsEditor();
        };

        refreshCustomProfile = scan;
        api.dom.observe(scan, { throttle: 350 });
        api.on(window, "beecord-ranks", scan);
        scan();

        const loc = readLocalSelf();
        const me = myId();
        if (me && (loc.handle || loc.badges.length)) {
            const remote = window.__beecordRanks?.customProfiles?.[me];
            if (!remote) saveRemoteProfile(loc.handle, loc.badges);
        }

        api.cleanup(() => {
            refreshCustomProfile = null;
            bcpCreateEditor = null;
            for (const el of document.querySelectorAll("[data-bcp-orig]")) restoreSafeText(el);
            for (const b of document.querySelectorAll("[data-bcp-badge], .bcp-badges-row, .bcp-ed-card")) b.remove();
        });
    },

    options(api) {
        const { h, row, toggle, note } = api.ui;
        const editor = bcpCreateEditor
            ? bcpCreateEditor()
            : note("Enable the Custom Profile plugin to edit your username and Discord badges.");
        return [
            note("Customize your unique client-sided Skycord username and Discord badges (also injected inside Discord Settings → Profiles)."),
            editor,
            row("Show claimed username in chat & DM list too",
                toggle(api.settings.get("replaceChatNames", true) !== false, v => {
                    api.settings.set("replaceChatNames", v);
                    if (refreshCustomProfile) refreshCustomProfile();
                }))
        ];
    }
});
