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
    version: "1.1.0",
    category: "Look",
    enabledByDefault: true,
    webpack: true,

    start(api) {
        const { h } = api.ui;
        api.log("Custom Profile loaded");

        const SNOW = /^\d{17,20}$/;
        const HANDLE_RE = /^[a-zA-Z0-9_.]{2,24}$/;
        const SELF_CACHE_KEY = "skycord_custom_profile_self";

        const png = b64 => "data:image/png;base64," + b64;
        const svg = body => "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' + body + "</svg>");

        const BADGES = [
            { id: "staff", name: "Discord Staff", src: png("iVBORw0KGgoAAAANSUhEUgAAABYAAAAXCAYAAAAP6L+eAAACBklEQVR4AbSUTW7CMBCFn50ehC6K1FuUkxRu0EZVf1bQFQJVtDegPQncohIs4CBN3Hl27DgmQemilkmIx/P5eWZsjX9qvcF38+9Bvtgd8sV+2kdLb/DHy/URUJ+AmeU9FghgKrpf7jb5GUVl+fMF1wZ+Afo9zPc3brh+WjCNWmcbZXADY8QJrc2qVphExgH9Sm1E0O5AjrdZsMqytQw4oMI4X+7G8t3ay6LYikHCIk/XnR9gF3FDgAMbDGAg8YNrBusueKX61U08efpFHHj1NLxcPQ8nfeG6ULHimH70ObKKvaUPnIliTL1P8hbFZkx4A8xJbXCflA5oql7gcKEgMP414AoTG1eZUGRmKq/QjcK2LIsRoGbwTXK1erp6PVHs7YTrUo1Wj0ObVNa4LcdqAqHvj8MRFyUIhBPKXAHtimXc9reXK5YWUigEQiiiRjjF+KFOxX5CCrW7kK16e9f7LLgNyl0wiT6hfwafg5ZyhOUoH7oOERc7UUwlXVA6NCqDJ1QuLfrQFv8aYG6RSuLsM6bcvncyRTGR/1HtmplW2TSFBzCh3KI4hZ5CaWB5wd7LqJvCWOuL2xgewCmU90astKYALC1IyaHRRHmWhXs5gFnwYV5U6GEs+ePgqENCn+owQVoNZuzEKGPHuNDlu7PzVhSjwNUs9Qlgxo7GarLM79c5v1LfcPgFAAD//6iAyKgAAAAGSURBVAMA34gWPvqKIOUAAAAASUVORK5CYII=") },
            { id: "partner", name: "Partnered Server Owner", src: png("iVBORw0KGgoAAAANSUhEUgAAACoAAAAgCAYAAABkWOo9AAADT0lEQVR4AeyWT27TQBTG30xZILGCpBs2uGdgT509d6BdsOEACBeJJELCR2CD1CDOwJa4Ys8VWlYskignqIfvm7ETO7YnjlOpqpTRvIznz/vNlzfjGWt5IOkg9K4X6hDRQ0Q3IxDGiyHsEnYNMzCWNLTNws3xbephvAzAybjzKZ4LXNbnZ02cyh4N4/lZGC8MHEYwOgYomVnS0KY5CUUP2bHNMoGXIuk1xmZclf9ZMmGsKwRhUcstCYVAwBQMuO0ZcBnBB+DmCKN/KE4g/uB2KEYEMHJLOlZCHVDawqSQANaMxLDQZh/DeD7FAyOIYufMlV0xrdAwthHpCqQCiBVGAdFdBmzgcotwOWWfBKbVJlaoiC6FeQ8yRKbYv8sgiZ7egHsCFkr8ds5Om8bycLkxQWfSpiNYJbEDDNhHbDD4MjtFRNUpQJ5sEnRiW5hzlBNYm7xNLIWDKTBy7RzSlFKlX0Go5MeEVJNJkqg/SKLeGOUEJcRqLicmqI7eaKkTyz86AucEBqbjihyB2yxWiVihG/xi1YyLNT5z73ESkZRLyiafZWJnYeZ37nzLLuwTqc61HmUCRhSwdVPbpyQ6xpaw0eUy+tzA5/HVfOs450cejnpBoZ4B2rt/XSQ0I+thWBkQq3h1Dm2t9ufWtwX/QqjxTYJD152LRXZovwN4N6+OoZZiBeei8yvysuc3WVktjLqCUIUlrPZlLYEIj5qFvXlC3DTh6jtAIQLs20kssLkfBedcfluwHd0NGUL194a+vBlihWct3vQKDH1dxAr8LCvjijcpSX9ot8+ML6peCDoxKcW6N1tEt9kGcGudJ9OLYy49HXiOsexsEMs3e9dt0GY+bY9ILL1IFlUcum0cm8aYG8fJeZqR5QHf5NCiPcVlw28GrFM+Oon6hGIf5i2lclsFt02fwlbjnGjNaHRh4iSiSJ7VDmkj6h4ZiR7AGldkqz0LmECEtteh1CSKdTcRmYKx0ibxqgZzLZJOJaFscPD+4DZ9/Fwp9dqIfFLGfKWh/y1NH6UvIQAw3tVuadDemB2zNy4y67hgKljtFqwIzWf7/fHJv+mHZz+vot7n6UX/HQ2Qb7Rf74//5ON2KYvMOq6P1SjU53QffQehdx31BxPR/wAAAP//ZwbEcgAAAAZJREFUAwAk15FQEsWaHQAAAABJRU5ErkJggg==") },
            { id: "certified_moderator", name: "Moderator Programs Alumni", src: svg('<path fill="#5865f2" d="M12 2 4.5 5.2v6c0 4.9 3.2 9.3 7.5 10.6 4.3-1.3 7.5-5.7 7.5-10.6v-6L12 2z"/><path fill="#57f287" d="M12 5.2 7 7.4v3.8c0 3.4 2.1 6.4 5 7.4 2.9-1 5-4 5-7.4V7.4l-5-2.2z"/><circle cx="12" cy="11.5" r="2.2" fill="#fff"/>') },
            { id: "hypesquad_events", name: "HypeSquad Events", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACx0lEQVR4AcRWUXLaMBB9ckNmegtyE/iqOUXISQInCTkF7hfcJL1FZ0Iz6nuLpWJbtmzoJBqvJa92V2+fVrYLfHG7CcDpZ/ksuSWHmwDAY+M91r/35fxaEFcDCJk7YH5X4PFTAGjRU1Ue3qvyDcw+LsqxdPXcS9SPGBQjbBomnhkr64aSD7Vu4Txe+Tj6mgRg9qPaOocdQfxKruCxnK2qY3KuRzkJgGIYCCAF4Dh1cbAVp325YD/1SvmkdINxdXoKOEw6y3Kqox5ZiEtJ2JKLudok3clOBf3N4VDwHL8yyMaqmC+WtEtTS5+nWVnZfov2+7J6kO77qkptTcNZjN85nE+Rx7b4AFQ0R6tij42QYaBpkftVtWubpHSXNiFrMn6QXqzJp1BAeGylNPGYxIb5ZG6NrGtb5/GkYaGbaGQvJtgBgQ1uy4uQ48omX72cGPDQChFPjAGwSY9/LJgCIJC1CiW3LUi0mDXQPR0Xa0UAbRZQN4KYc4s2ykQZ1ereTjayJfpDj1HMXvMRgB64UIcF059vixwb7/tybRWeyvocA+01GgD6WAi+kY3EcdU2OYfch6iRveI2AEgBjyEWziYea+2xPfAm2um34XD4SsTuAMixoBXEhHd41FjCrXlWn5FO9rI3AMqGR+4tCCe6lUtl61rIT9kT0Lo113nki2ce4quXr4wMgLLm/u0YaC7RRE5kJxZYdLl9t1Cyj8JPutbUhAHQQJ/ZPx4PRJp9n8tewoDKfAxbMofF1j8D/ytMwVsEwDH0Wv6gARzyBYWJjTH10QqZB+8GACkFQmwQ7tIQS3mDWAwmZTETcToAgo2Q/gc2jqmswxrqewFoMrJB+vQ8Seijf4aczyCA4Cz6xhZojvIQM/SjAMhYbGS3hFnnKFesSxkNQE4CITbaBTo1a8UKMglAcGoVaLbQgl+qvwqAAgU2coUm2yH5CwAA//9DBK73AAAABklEQVQDALffVlA3mMRmAAAAAElFTkSuQmCC") },
            { id: "hypesquad_bravery", name: "HypeSquad Bravery", src: png("iVBORw0KGgoAAAANSUhEUgAAAB4AAAAgCAYAAAAFQMh/AAACTUlEQVR4AeyW71ECMRDF41EBFQidcJUooxbhqCOMOhahjnQCnXhWQAMy+H6ZC+ZgcwT/4Bec7CWX7O7bt7ldKV4e5qfP9/PpPgXMYrl0J865gduvHBcC/JdxAN5b2g+pJtUVj78WK9VVp+P6Av6NAGa1L7lrDgt48PHhejIoj47cyH3vr8L2/LpbLhbu1nJhATsZ3Q4vu9XZVXesAHZlPxNgH9sa8LSeG5MJLI3B092cNuoIQOA57Cu131Kgpez9UP9/9QvjkQL2rIM+4DBQACn2nuXFTXcWbOrZZMtZEliHK9Za+0EAAofRxG/ooWsZxiy15UcbWxTagBusUUZq8DFrCd/BKgi9xyPJFqUUsC8DiwlGgGueiG0IQK9f4/VxTlX0uXPtmmWZAh6oDKY4kKE5lPKx7t1kS2CUpAKbyrgn2RgpYBR7gOvXglmHOEfJEmxqUOvY77UBo9BTukY44mWbkCF9VFNstukCbN5BbIgjOXzDcbwfrwlOGXrTnq9/zW3jveh03FhpyWmNZuoJRkFlsSQSkSj5NgruSotscBmOBOTZ0912YOk7W2gypJpAHOBin+pMXid6ePbKFF9ttJ1cbnS2FTAmsBd4Tl9G3SwTDmJRcCOrHzSAMQAc9hjw/gPxqcWX5WMDOChhIPa5qQ9mYd5IbTgIcxIYBdgLvPFPgf02IVNWatdtWoFRrsFzvvrW1OIrlq3AKANO6lVKsGdrXfidVoZSWT+03rOAgyGOlfr1e58otX2CC3o5807AOARA4L7k6vscsr+rfAIAAP//wKHeuwAAAAZJREFUAwBMETSlZ9LhPAAAAABJRU5ErkJggg==") },
            { id: "hypesquad_brilliance", name: "HypeSquad Brilliance", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAADOElEQVR4AbSWX3LTMBDGJdMXZpozkJyE5CQNL9AjMIWZNjPQ4QiFl7YnSThJwxmSGV5IzPdbS0ZWbBN30ow2kvbvt6u1rcIN+P3+eDnefL6cbq7eX28/fbgXLQPdG+/qcj7AnakeBYCgBNq9Kp98WS699zeyJthUMzQ3ni8B9YTu9kgwvQBCYAsaAmn67xhLY+oCGHxo3zk6AWxUZrKVJQ41PWuM8YGvLutWAJTQStplNZCPry4QBwAILv9T0UkHIOT7PnfaABBQnjx4EnQeYtSsGgDNAspa8kILxZgTK7qvAahZriPzhWcas45lALbVM5uXfnVCIPiCostprIIB0DN7ESVhXpfeL8qy5IUTWM+b8PFq59/JupFgrHgFwLmG0DlHmS5Gtz8WMp7gxA3/rbHFh96gdckTN2PWRSg/65ysTK+/3a1x4krLYp0rte0BfP71+wTbUGpe27mqfVeK0u3f5JKwtyqEtTu/vXtQRjOcR17LXGcdZbHUcd+Y9/u3hffeStEQ/NtYFeKWjEY6FvXHTLxGNQAWs5bMRsg+P16T8UdseqAPAFU4OL/Rl7sV1cAJRHCAsU6pN/tKcQyAatn+b48O94BcTDXEM3lbcMniMJ24yeY1ABqlTBTWymylss5CsERULXUUi9CcFSP7x9Z0Mn66LRSkC8BYZ3Sz0Wc5NUjXHMW5mjPlpWtsdQzLlJeuiV24oviZMvM1IPQVewoNlYtb9xwZNti2KgSmd8Wv4uyP66qAS34045KMEl7rEp2drm4S9jW3xM4e7SKcb1+jmDJ/ZERmZMg+JXiSxftiKupaPyCgCdVHfsHmSBorwyWZRv2tPma7KuvOZz7qxlnN+cjaANBM2hxVBekxrEGVsd2A9TE7uOmg1EOrENMZABSFaEgVMIE456OzxgBKY9UAQKTH4gaFlyRiECvGqAHAGPGeP8EdAF8dtCJGKmsAQHC2Lx5ByfrEZG/V3OcBAB5LUJ4SBL54LefB2R8AgAkBQl+8idZDng6pNwZXuxm+Gtxk0wkAHaoBcnUt3/8hQCywbCdpw+Ezp14AURkncjaziuhqRkkl400GKOgBHkCl50V1YOn1jr8AAAD//zfVgcAAAAAGSURBVAMANz2LTFAwkY4AAAAASUVORK5CYII=") },
            { id: "hypesquad_balance", name: "HypeSquad Balance", src: svg('<path fill="#45ddc0" d="M12 2.5 4.5 6.8v7.6L12 21.5l7.5-7.1V6.8L12 2.5z"/><path fill="#fff" d="M8 9h8v2H8zm1.5 4h5v2h-5z"/>') },
            { id: "bug_hunter_1", name: "Bug Hunter", src: svg('<circle cx="12" cy="12" r="9.5" fill="#23a55a" opacity=".2"/><path fill="#3ba55c" d="M14 6.1V4h-4v2.1a5.5 5.5 0 0 0-3.4 4.4H4v2h2.5v1.5H4v2h2.9a5.5 5.5 0 0 0 10.2 0H20v-2h-2.5v-1.5H20v-2h-2.6A5.5 5.5 0 0 0 14 6.1zM12 17a3.5 3.5 0 0 1-3.5-3.5v-2a3.5 3.5 0 0 1 7 0v2A3.5 3.5 0 0 1 12 17z"/>') },
            { id: "bug_hunter_2", name: "Bug Hunter Level 2 (Gold)", src: svg('<circle cx="12" cy="12" r="9.5" fill="#faa61a" opacity=".22"/><path fill="#faa61a" d="M14 6.1V4h-4v2.1a5.5 5.5 0 0 0-3.4 4.4H4v2h2.5v1.5H4v2h2.9a5.5 5.5 0 0 0 10.2 0H20v-2h-2.5v-1.5H20v-2h-2.6A5.5 5.5 0 0 0 14 6.1zM12 17a3.5 3.5 0 0 1-3.5-3.5v-2a3.5 3.5 0 0 1 7 0v2A3.5 3.5 0 0 1 12 17z"/><circle cx="12" cy="12.5" r="1.4" fill="#fff"/>') },
            { id: "active_developer", name: "Active Developer", src: svg('<path fill="#23a55a" d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5z"/><path fill="#fff" d="M12 6.8 8.3 12l3.7 5.2 3.7-5.2L12 6.8zm0 2.9 1.6 2.3L12 14.3 10.4 12 12 9.7z"/>') },
            { id: "early_developer", name: "Early Verified Bot Developer", src: png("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") },
            { id: "early_supporter", name: "Early Supporter", src: svg('<path fill="#7289da" d="M7.5 4h9L21 9.5 12 20.5 3 9.5 7.5 4z"/><path fill="#b9c6ff" d="M12 4h4.5L21 9.5H12V4zM3 9.5h9l0 11L3 9.5z"/>') },
            { id: "nitro", name: "Discord Nitro", src: png("iVBORw0KGgoAAAANSUhEUgAAACoAAAAgCAYAAABkWOo9AAAEZUlEQVR4AdRXS2hUVxj+zxmjpbbaJrVCLXamVFIo6arQRV+GrkLbJKVYKJm0SdtVadNdS4s6J3Eh6i4BNz4SHQO60TEI7jS+FuJOgxgVEwUFoxEfKPhIjv93nXPvuTf3NZnZOJxv7v84/3++85/HnZH0knwqIvpdXv3Ymld/Vo2fe5t/+KXvo0pqlJpoW2dhUAq9Twg9UDX07JFnszNjnHOiNb++0N6lskmkUxPlRF2MWresEELpGX00iXAlREdrzdLK5xKOqm5qoiIjurXWipNPBsBqzVrWVDeYMTXR0pCaHNnT13uw2JuzwRPIcdJaVhvV7WrvVL6tlpookwltmIAgsSvUWTa+Vb+UPvu0iRpXrSTIZXPcI6tJ+w6ZQ7SlQy1Zs0a9Zkdir7Tn1eok4BBw0kE7FjIItbZ8Tjv6/6NN6g/6teNb+uevDkeGDh/6xQDboGD8si1f2LZQ6ntPXtEPeNAOOFo712/nvTKhhT6aBMGnFjE2UDmQaWv5wja7MiYBH/okEHa3gCShvzEZZEZ+ApkHfw/P+QAkUTk79vGTpxQE/IYwYqCHgVfLqaqUQq5m5X8hZM/iJfWOMVNX9zsHDTFwSKLAbn/DwDbJBw8f0Zlz5+ns+KU5uD51yw3GtkCsa/AL2e87130lD+xWF0eKfRtLuwsDwwM999Fn/461V/lkdzOao8AHqBt9bWBAW79wBTeZbfHkGzdvOVWGBSSDsbAbzGjxpTRKLZ72EtoVi8p9++5d19XQsNSVg4KQKYg6p5/vNNxrBnzoCrxdnG1ikuL6MTL2Iypm9Kgn+qAv/KiqPVHYXMxSNraiIOmcftKDTMwFHzbFSSJ/SNyYmmJ3ujY+4W2Pxg9WRgbFEqVnFEmGAp+Gem/pcIgC7lTq9J17kf1iiZb2qFFBL97xWmsFRGUav3zNdTXmsrRoYZ2rxwm5d1e47vFLXg7XWBZiiaJPqaiG8I43YBuuK3742/S0Vw2QbHjzDX+HEO31xa8SEOLymfilcyyRqC+CFa5w6Hv9Ni+bXZEVby9LrOqH73s769Tpc4QcPMScJrQ8XjFRylBoRYk/O4cP+QaLq+o7y5dxhNcQ62l+KbNoQeUVLfHPPU4TShYVsQdEVT9uXEVhgI/zOG3zwLDzjPgaxQuo8opyNj5UoUTZRVh+kAVp6NivYYAPfUASMdDDILTohX1eROUCiX3qXYDIZAH7bUv/MB08fMKyeiIIwvev2upMzPPMkUZx88Calij6usDy86FyZuoaAwLIjBw+Sb/1bCQQQuUAo8MXCJmjmmrCMS+iCMS1xVtAQU4CSGN5gaS+xs8km001YZs3UQTjbk1LFv3TIkgScVURRYIak50MI4lxqiaKJCBb7b9RrAz/9s3Zy43cBjUhimQ4YDxQc5kw/h3AnIRJEEQMJhvXuWZEzSBlwt2SxHJGE+Nr9v1toGn2J4DtTTyxHAgihv2xTcZ6q3AeKKopxhjjCBPqNxgpbtgLsH2skvTPAQAA///QHkVDAAAABklEQVQDAFn1Xl9shKbCAAAAAElFTkSuQmCC") },
            { id: "boost_1", name: "Server Boosting (1 Month)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAABzElEQVR4AdxUvU4CQRD+jkO8KISfEDUSEq3sNNGOCJKYWOoL+AB21lr4ClYWVjb2+ggoRhtjaWViIgEjkIDhUBGOdSe4cnd7R7iohV72y+zMzn7f7Nxmffjl758KsEM24rVzbnukFrGt1xkUOlfslDEvqF0/6M3N4qK9MEkAqnqEGltCuWvPdfW7j200S/VAo6lf2pNkASAL+gomAcYDTlB4nKNxW0V8IonJ6dlRHrEMJ4FeQp0zzr8DhAVu7cgaeazz1FWWCyMObSzIHXm4C8i5/UjEd4GImkaT5VBu907cX7XMvAuEOXnUv/xFHlPPoVg4LY43Aao8ZiMPqxkLo80ZXiCq5mGvnMh1IwdmYzW5wwkQubnn1BYibxhnqBjf/AfUFjfyqrFiKtZxOvgERO7YFpbDEOSk6C5AN8ONvDL4ahKxgLsAZYh7Lnqu88o9kBOFo8Dbi45qqQDsdLLY50fZ62aw3QZ2P32KmZH2AwlHKkjRp9J9q1ouIBiKAvQcEQxeC4HmTrjjwZQKrPlbPNMyJIHQeDA1EtBamsvbYtktnCIXeGYtRJWkCAkrCYwfJ26mTuY05SCgeMKGT1MySkUQCysJiIWfsn9f4AMAAP//Ly+SiwAAAAZJREFUAwDGKfMxvJcVnwAAAABJRU5ErkJggg==") },
            { id: "boost_2", name: "Server Boosting (2 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAC70lEQVR4AeSQzU8TQRjGn2nZ1qUFbQoUELAINmoUQqIBEqTFeOLgH6AxwYOJQa4e8AJe9GCMiZFGo0Yw0cSveDF6MJEWDwIHTHowQsI3FNoCQS30Y7s7zi7d2lJa64GTm3nfmXnmnec3+2qwy99/BqCd0Q76IPaMXg5Zc+1sTi2iXYKDXokOguAJLNpzaNF7qFPszgWSFSC/VDGmdJCZOVhsDSMpQLnmBn0s+ehd4QyyfBkBtDPSA612mt39Y2wnwxAlH9O2hpmUoCrvI30oDdHusG1LTM1pgHg7pkFIb6L0CDzokr7jhNSEhpgFleIUItKvxHkxOYVG/Th9JN5KaPFFGgCSZGdnVhZAMVnEJXxCO62DnhxWNDmZxIM4GSvAMeqFkQk/KDAWkyPIdikjHZB8fEEyoJCeTpaUdaF2GNU6oIaUoz4WwigzX2UQ5TA1ZQek1oL9xQQquRGYtU0IiW7MRoEQFbaXJe9zA2gQRBnnRjlnUy57hQksi3YUcS5UcJKiZUh/B5i0QzigM7LXl2FVHMG80AieBGDVzcNAHPDHJjN4K3J2gFWXh33aVgSpGzNRGwQpn7VoDKa8ZmzSSUyzFm1INYpThpQdAGgxJwBrMTtrzxBKueOgZBMLUS/8giODZ4q8IyAcCiKwNIuFsx4+Goguo4oDa1Era8dXZt4CARWKywr5gn5sIMuXBljxzRtZIBLZVK75eyZL128vhSLv1yewITUoYhjf8I54MIBmrJH9iiYnjcYtT8mRBih+U3s1LC3uyTfu9aiFwcEAH3DO2VbveH0YJcPoI0cxjjr1HJT2kj4dIfc4V0KLL9IAsn7oQ3vE/MJabzKXdeh5g1/W5AhN/bTgM5rkdTxcEMVq4tRfj+/Tph0BapXxaclAyetaC28ovMbp+Iiqs9kFQtrYq9vIfX6G7TOOrAD1VtHL6pulb217+Hzjc1BcVIx3aIdanzznBFAvFL2qOU+cun51n8v8T4BcDLfX7DrgNwAAAP//J7ocpgAAAAZJREFUAwBkWf0xkYeBzwAAAABJRU5ErkJggg==") },
            { id: "boost_3", name: "Server Boosting (3 Months)", src: svg('<path fill="#e85df2" d="M12 2.5 20 8l-2.5 11.5h-11L4 8l8-5.5z"/><path fill="#ffd6ff" d="M12 6.5 16 10l-1.3 6h-5.4L8 10l4-3.5z"/>') },
            { id: "boost_6", name: "Server Boosting (6 Months)", src: svg('<path fill="#df4fe6" d="M12 2 19.5 7 21 15l-9 7-9-7L4.5 7 12 2z"/><path fill="#ffe0ff" d="M12 6.5 16.2 10l-1.5 6.2H9.3L7.8 10 12 6.5z"/>') },
            { id: "boost_9", name: "Server Boosting (9 Months)", src: svg('<path fill="#d645da" d="M12 2 20 6.5v11L12 22l-8-4.5v-11L12 2z"/><path fill="#fff" opacity=".85" d="M12 6 16.5 10l-1.8 6.5H9.3L7.5 10 12 6z"/>') },
            { id: "boost_12", name: "Server Boosting (12 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAACa0lEQVR4AcyTTWvUUBSG35tJE20pgxG1pR1xynQxonRRUHBVwR/gRkRXbnTlSgUXLoqgG6Eu3YlCF/4Fd467Qt0oQ6FddEZnRnTEmVLIJPORXM+57UiaNCazEBry3tyPc97n3pNEw3++jh5APnLyoxw6cgK5eWlZbl5+wwobyYe9D7hifhoFEgHAl18h5R1AVoMAZQ4swRLWKJAoAHRJLQ9f+0g9df81VyNqRoBEAKK4/lYU16qkElnhgPkkashInkbak0QAe9l7bcT8puziTH8bnu+piBQniQXIB91lMlkiAbxzNjdRgI45zA2+Q5ceBrTalhZmjNvUO/SOBRyIviElTBTUnC6Ac0YORd/G+z6wQYepDXS1dkiTDiBEU+Wy+RR57ZDpT38L+69DrcU06QCcPDS3faBNgFOZKZ5OUjqAQQXKjQFD82wGGBeTSea8ng4wrZ8Fl4V3zuYWAZpegw2SlAiQVGjZ8YQqC5tnKaVBL9f1jSRzXqdofkTluPbp3fYvNOvbaD2pTsgJrQXe+Y8B4MgNvBPqq/LHornBmVjA8Vcn7vf7Xcenf6rX7mZ2VupZVHp1Zb4qzsMGOtMC365nfouX5tOgabAfCxAQ8uRqfsI4Nu5wgluxM83nlVnsm/McVW/dntFeq35MEwvg+DDE26Xy0M5bCxq27upO9Zb+4kJOPC43ZLlck2XOCeufAA4OQ3jO+uyXDFNYuoYSGd8zO1g0XSzyWliJAE4IQUpixbiazwvX9VEQAtfm50WXxbFhpQJw0hDC5jxmLcyKNV/iGffjlBrABgzhZ1AXc+JLcBzujwQIJ6cZ/wEAAP//BMRXfQAAAAZJREFUAwCEYe0xJ0JmjgAAAABJRU5ErkJggg==") },
            { id: "boost_15", name: "Server Boosting (15 Months)", src: svg('<path fill="#ff4d9e" d="M12 2 19 5.5 22 12l-3 6.5L12 22l-7-3.5L2 12l3-6.5L12 2z"/><path fill="#ffe4f2" d="M12 6 17 11l-5 7-5-7 5-5z"/>') },
            { id: "boost_18", name: "Server Boosting (18 Months)", src: svg('<path fill="#ff4088" d="M12 2 20.5 6.5 21 15l-9 7-9-7 .5-8.5L12 2z"/><path fill="#fff" opacity=".9" d="M12 5.8 16.5 11l-4.5 6.2L7.5 11 12 5.8z"/>') },
            { id: "boost_24", name: "Server Boosting (24+ Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAADI0lEQVR4AdRTTUhUURT+7nu+SUcZzcxJHH8Swcq/2rXQspZBUdSiTYVQi1CkiHZG2a5aKP0QEkJlGlTgqkWbDGxjUZJlChlmZqaizaik48x7p3PfzLwZHUezCOpyv3u/c+93z3fvmXkK/nL79wyojXJX8+hVvYBuebswpb/6IwPq3V4RQmQiujt3Cn1iK5LVVGrxXozcW45Hv0AxdkIY7YBulYIGZnPxRqm3EtlstXTff8iKlyHRBhC5EOI2FJFjnXugdllcEg0C82iUdCVEGYiCzsoAXtTRndkyavB+wBhSIFsmAV5DMkCWqtXw8EuuBxaWHqMMZK3p5lw7nZkndKsdGBL55lEHj/sZBX4gjo2Ywi4cSFCr6J5hUNBs8b9MkboQZGKz1v1KRWjNnGXy3cw0AZTagDLmc8GXMEWSEKbZlKiC29cml0JQQsSc7XQO6XAj1DYzqeLbHmEUcHKXBnzXgUkfsIPnPby+hdHNr+rgNbfuFpW2bXzK6gsMxLGE59ig77V2h4NsXRyQogIjnMity/oDGWz2jXkjr3nYREozjDo5RWKBgdwwTTahSXJM8fiREztYNsw39HFZ0tnMHowfccwSs5cap8XR+AaTRwysjIiCVJywHdfT5genPRMYa+qH/voHkMDSbK6/n287wmajLHbyK3L4Ai4xsVRyVoBPySkas57pwRk20HU/1Lw1gDMOGOVyTOphcaIAsjlFutrXM0z7er5Q1MfHu2F9JNO9erYVO1TMXBnDRO1noJmT9lo7AeKnJMNALhHyAgvhMaZBWMK/7eEeTL8cx7xnFpC/y1M2aWXFJGGaP8HxHJFWnCWuFmWJy91DVP1uiA7yrtl/ycBU8qBqGiEJXCcOZO/XwbeGEUfxMpRQFCSSgF1yiRUNZFK7K+VTalFmjbO1QBF1Ng0lejnyjWfQyO/o1OEcIPfbIap5P0xnizLFpWKXaJbJJWIaaMna4+TC9Tdk0pR618b482uvyQMSgr8XcTJ+l2mW4StHknjCtx4hA1/lfiRiGiRecFZLYIVmmh1Qq0pc4mFhlmhZLI9psFj4u/H/b/ATAAD//2LRmPgAAAAGSURBVAMAR04XQLn6biYAAAAASUVORK5CYII=") },
            { id: "wumpus", name: "Discord Wumpus Racer", src: png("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") },
            { id: "pomelo", name: "Originally known as", src: svg('<rect x="2.5" y="3.5" width="19" height="17" rx="5" fill="#23a55a"/><path fill="#fff" d="M9.6 7.5h1.6l-.5 2.7h2.4l.5-2.7h1.6l-.5 2.7h2.1v1.5h-2.4l-.4 2h2.2v1.5h-2.5l-.5 2.8h-1.6l.5-2.8H9.8l-.5 2.8H7.7l.5-2.8H6.1v-1.5h2.4l.4-2H6.7v-1.5h2.5l.4-2.7zm.9 4.2-.4 2h2.4l.4-2h-2.4z"/>') },
            { id: "quest", name: "Completed a Quest", src: svg('<circle cx="12" cy="12" r="9.5" fill="#5865f2"/><path fill="#f4ca6c" d="m12 5.2 2 4.5 4.8.5-3.6 3.3 1 4.8L12 15.8l-4.2 2.5 1-4.8-3.6-3.3 4.8-.5 2-4.5z"/>') },
            { id: "orb", name: "Discord Orbs Apprentice", src: svg('<circle cx="12" cy="12" r="9.5" fill="#312b52"/><circle cx="12" cy="12" r="6" fill="#b69cf0"/><circle cx="10.2" cy="10.2" r="2" fill="#fff" opacity=".85"/>') }
        ];
        const BADGE_MAP = new Map(BADGES.map(b => [b.id, b]));

        api.addStyle(`
        .bcp-badges-row{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0 2px;padding:3px 6px;border-radius:8px;
            background:var(--background-surface-high,rgba(255,255,255,.04));border:1px solid var(--border-subtle,rgba(255,255,255,.07))}
        .bcp-badge-item{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;flex:none;cursor:default}
        .bcp-badge-item img{width:18px;height:18px;object-fit:contain;display:block;pointer-events:none}

        .bcp-ed-card,#blxstncord-panel .bcp-ed-card{margin:10px 0;padding:12px 14px;border-radius:10px;
            background:var(--background-surface-high,var(--ig-panel,#111622));
            border:1px solid color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 26%,var(--border-subtle,rgba(255,255,255,.1)));
            color:var(--text-default,var(--ig-feature,#dbdee1));font-family:var(--font-primary,"gg sans",sans-serif)}
        .bcp-ed-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap}
        .bcp-ed-title{font-size:13px;font-weight:700;color:var(--header-primary,var(--ig-bright,#f1f6ff));display:flex;align-items:center;gap:8px}
        .bcp-ed-tag{font-size:10px;font-weight:700;padding:2px 6px;border-radius:5px;letter-spacing:.04em;text-transform:uppercase;
            color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)));background:color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 16%,transparent)}
        .bcp-ed-grid,#blxstncord-panel .bcp-ed-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:6px;margin:10px 0 4px}
        .bcp-ed-card button.bcp-ed-b,#blxstncord-panel .bcp-ed-card button.bcp-ed-b{
            position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:38px;border-radius:8px;cursor:pointer;
            background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.09);box-sizing:border-box;
            transition:transform .12s,border-color .14s,background .14s,box-shadow .14s}
        .bcp-ed-card button.bcp-ed-b:hover,#blxstncord-panel .bcp-ed-card button.bcp-ed-b:hover{
            transform:translateY(-1px);background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.24)}
        .bcp-ed-card button.bcp-ed-b.on,#blxstncord-panel .bcp-ed-card button.bcp-ed-b.on{
            background:color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 22%,transparent);
            border-color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)));
            box-shadow:0 0 10px color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 28%,transparent)}
        .bcp-ed-b img{width:22px;height:22px;object-fit:contain;display:block;pointer-events:none}
        .bcp-ed-in-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}
        .bcp-ed-in{flex:1;min-width:160px;height:34px;padding:0 10px;border-radius:8px;outline:none;font:600 13px var(--font-primary,sans-serif);
            color:var(--header-primary,var(--ig-bright,#fff));background:var(--input-background,var(--ig-input,rgba(0,0,0,.3)));
            border:1px solid var(--border-normal,var(--ig-input-border,rgba(255,255,255,.14)))}
        .bcp-ed-in:focus{border-color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)))}
        .bcp-ed-card button.bcp-ed-btn,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn{
            display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 12px;border-radius:8px;border:none;cursor:pointer;
            font:700 12px var(--font-primary,sans-serif);color:#fff;background:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#5865f2)));
            transition:filter .14s,transform .1s}
        .bcp-ed-card button.bcp-ed-btn:hover,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn:hover{filter:brightness(1.1)}
        .bcp-ed-card button.bcp-ed-btn:active,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn:active{transform:scale(.97)}
        .bcp-ed-card button.bcp-ed-btn.ghost,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn.ghost{
            background:rgba(255,255,255,.08);color:var(--text-default,var(--ig-feature,#dbdee1))}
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
            img.src = info.src || "";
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

        // ---------- shared live profile editor ----------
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
            const status = h("div", { class: "bcp-ed-status" }, "Claim a unique @username and click any badges below. Visible to all Skycord users.");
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
                    const btn = h("button", { type: "button", class: "bcp-ed-b" + (active ? " on" : ""), title: b.name, "aria-label": b.name });
                    const img = document.createElement("img");
                    img.src = b.src;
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
        const { row, toggle, note } = api.ui;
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
