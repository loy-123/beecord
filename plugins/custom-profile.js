// Custom Profile: claim a unique client-sided Skycord username (@handle) and showcase any official
// Discord badges (Staff, Partner, Bug Hunter, Developer, HypeSquad, Nitro, Boosters, etc.) synced
// via Skycord's shared server registry so all Skycord users see your profile changes and rank everywhere.
let refreshCustomProfile = null;
let bcpCreateEditor = null;
let bcpBridgeBound = false;
const bcpSavePending = new Map();
const bcpCheckPending = new Map();

(window.Skycord || window.beecord || window.blxstncord).definePlugin({
    id: "custom-profile",
    name: "Custom Profile",
    description: "Claim a 1+ char unique client-sided Skycord username, unlock all Discord avatar decorations free & equip all 23 Discord badges, synced for all Skycord users.",
    author: "Skycord",
    version: "1.3.0",
    category: "Look",
    enabledByDefault: true,
    webpack: true,

    start(api) {
        const { h } = api.ui;
        api.log("Custom Profile loaded");

        const SNOW = /^\d{17,20}$/;
        const HANDLE_RE = /^[a-zA-Z0-9_.]{1,24}$/;
        const SELF_CACHE_KEY = "skycord_custom_profile_self";
        const DECO_CACHE_KEY = "skycord_discord_decorations_v1";
        const decoUrl = (asset, animate = true) =>
            `https://cdn.discordapp.com/avatar-decoration-presets/${encodeURIComponent(asset)}.png?size=96&passthrough=${animate ? "true" : "false"}`;

        const png = b64 => "data:image/png;base64," + b64;

        const BADGES = [
            // Official & Special
            { id: "staff", group: "Official & Special", name: "Discord Staff", src: png("iVBORw0KGgoAAAANSUhEUgAAABYAAAAXCAYAAAAP6L+eAAAACXBIWXMAAAsTAAALEwEAmpwYAAACI0lEQVQ4y2NgIBb8/89YX3+fg4HaoKjnhkhR561nhZ03S6luQVHHrR6g4f+Bhj8u7ryZFrrqPzNBTQUt1yQLO24tA7kIl5rC3itCRR0334MMB1vQcfMyUI9FQedto/KOu/wYGoq7r8oDFT0Aa+i42YHPAYWdt8phBkMMv/WlqPPmVyC+XdRzWxYlUoBe3A1X2Hnzb2H7rRjcrn7ECQoKZMORfHAVrjBt5hlWoCt3Am08DlfUcfNPQcftMJyGd9yMAKr5h8XgO/X1/5lQFNfXX2EDGr4B2fCizhvhWA3uuhkIVPMZw9UdN38Ud9z0xtCAafitX0Wdt/1QIhkYUZBwxQwKhOE3PLEaDvTSRhSF3TcUIYbetAVa9hbVoFvnQfGCZvhUrGEIMfzWeqiianBc1D/lAqaIU2hhujm39ZYoUG0yzHAgezZGOGMY3nUrGMnQvSiGdt5cXV+/nwWeeTpvJQEdMR2vocgA3VCggd+BdH5x9wVusrMw2NCOW3sQht76WdB+y5eicgGfocAIcy1qv2VIfUM7bn4DYVCkEW1ofsdNTfQwLey67YGU6zaipd1ZBIvR4rYbppACBbuhiHL55gu0gmhP7sRb7DhKrZteQPwOWQPWHATKKO23/THLiVvrkZMfvMSClA3I6fTWWgKF/kLMLH0jBZuLzyFl04WEEjqoVARavg0pG2PPHKDCHii5BoRBqYL4zHPzKKHKgSwACkZs4gB31VI2oDzuMwAAAABJRU5ErkJggg==") },
            { id: "partner", group: "Official & Special", name: "Partnered Server Owner", src: png("iVBORw0KGgoAAAANSUhEUgAAACoAAAAgCAYAAABkWOo9AAAACXBIWXMAAAsTAAALEwEAmpwYAAADOklEQVRYw+1XW2wMURheFHHriwceCCGhgghFhHRnZktSUn1S4hIST8KLBxIvrKTmnNk2pXVNQ/BGREKIhEhcIxIvvLgkHpRodfdctkWISzu+M7vdbi87M9uptznJn9nsnPnmO//5v+8/E4mEIxzhCEdEiycna1Tu0Ii4iXiH+K5TLhEvdSIuGURsKG+xxxaLG6XppcAydSoeINoRPxHfgPlGJ/yWQfnO1Qk2xR9JEMyC2B6BOWxfbdwe54Wpm2KNRvgzH5g25nWC8O6IbY8aGi1uj8ZqT/sBGxDvo6asGAqyqtker1HeiOguFhfPXK29Zo8ZvGoqTgyDZC9oNyKRD1wdb5uIe/eHi5nFPdN/u4msRo30BAHNBL+t6lthVpLUPKf+AmIqbrktxx9vg5PM1dirijox0xEPYSuQABYsq+K1s1MGYTUjRbKPrGjTTFbm7BauIP8xEF4d0yNY8XmPl143LLHZsOQ2/G7ymyFkogPPLXTIWnyGykzuPuwI5A/jugWYW/H7rgeHpojjYYUmEX5lkJLjvNS/knnKoKw8U7NdU0H2Hl56QJXbQMdxFR7hT6F2ni40waAyWtC8LbHej1hArssNJydok29y82xF9E+hCUq5ruAJtlxtsWdmifihupk7UVbm8vxXRTRVeILc7pWJrA15dzLCf6MW9w8no0hGqxLTUxfDbdVoenY+4KrGTxM0Sx7CKp8b9Z1zc8r2k9ms1xoJNj8fc13Dl0m498LF8p4ootRr20DicrZz3VC9OG+ln6MWX6BephQOoSR9eu1fJOERsI8jToLDB486P+rUWUDPTEIsSzICk4uDGvwQJdOjNYhFmT5PxMOArVPGLL7SySxIjyRZddTsr15sR8BW11VJO+f01SxvHYGzQ3qgRnAwEXsCnnTuqBNTDq8+OR2LfxwA71eUyo0FDs3ioLKR4moIYoMLaHG7ZPCXgl3itMrMSb7ITPK1rr4YO5ZapqzHF0EqLvRalNtQc/DiFvWMVxZxvRgzO6b5/r4xGtpnIbu7sLojuslO6ZY8i8xZaAJ7Ncp05afFfjNVNfNS9P6Y6vfArgf2OXXgUDtpEFmj7odfrOEIx38e/wAfZgL0YwlnowAAAABJRU5ErkJggg==") },
            { id: "hypesquad_events", group: "Official & Special", name: "HypeSquad Events", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAACi0lEQVRYw9VXvWsUQRQ/TeFHEQQTUfEPiCIi6VIEEZPdt+eJQQ02klIIaFJaprUL2tmmSBFIc+ru7CkEk1gIKhYhCGIh+Bkk2Kh3e6fj7+3lvud2Zu9LsjCwzM6b33u/9+Y3bxOJ3fwEwroVCLr9X8ClS/sCYX/E+CKXJg/0PnrPnskLkjzwPtsT0Lxn3wfgKkddAq84Qd/wfZ3XdM2BgnCuAyioBy87IewC1kx1lwWfLgEoq2AAjllXe5WKZw0MYK6lzXKePRy/AJHvRga+toSd9+gdvH+AY9VvePwGd0A3YHclHPyOOf5muEc/YzI2F9ZUsYDoc144E1rjJxcOczHKubm95Tm8h3P4pk2fsAhsfWDMgks3EhCRPnizWalkWpLp1EDHhWvl8qEw6kra3jJ2+XjV5xPVfq1jRSusFKtmbd1UnRgpE3uQjzeKwnooM2PHW47aHz8CRhcUmvGKMeu8dCaaiMt24NPN2KLl0SRst5Si5VKyyfmmFxEq9xjVe0Ib9aPkUUS93GwfYDyPUDnHaWpYTMkPZqOBvuqoPfoetQdyf16ncuvRG4SqN6+wm9fZgcWnJtfsqMFGf3L++OmSTTaTPMlzWjvPHjHUenqpd4IWK50RLWpZE/ZaZMWCwvelYRQN1nDkxtHzmioMxqzRAUQxjUW/9JHUUOryiGUDDMZSFnJWWEOg6nWcDWOOjZxLZ7TNJii6a0KrOVP0N7xx06mDcZqOMRh+6gA494oXW229B5HjdBvgGenZx9q7RrlAoX5Iyc8YwL9RaHeqe4a2n6xLp1Q3pkIlN3N+8mx3/oZWzu0HyL2wqNTitBCr0Npoza1iC1c+21vcrvf235Cv3R0h4vdd+4f9D//Yt0IkRoTPAAAAAElFTkSuQmCC") },
            { id: "developer", group: "Official & Special", name: "Early Verified Bot Developer", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAABvUlEQVRIx2NgGAXkAvuiGyK2+XdnEsJ2BXdnOGdfEybZArv8u9OBmv8Tg23z70wlyXDrgtvaQNf9JtqCgjt/bPLu6hFtAdDwfXhc+9wu/85bDLn8u3uJMzzvbjCq5jvv0CwosK/fzwIUr0eXA1ochD9i6+9zADXdQ9K0AqipDsWCnAeKEF/eWQS2JP/uAiTH3AOZgSdo7tQgGw52af7daiQXXoA4ZD+LbcHdN8Cwr2Wo/8+EasndKqyGOxXelAZq+gx1yeLQ0P/MYM0Fd9YgIvNuIziFFd52hPLXgtSA1EJ8BBb7DDILM1kCDcVi+BzU1HLbCOzTgrsTkYJlDswSuBn5d5aQY8FDBob/jBAL7txHSqJz0S0AOmAZ0UEECgao2GRw+OffN0CydD1GEOXf+WKfe0sGV+6tRo9kUESC+DZ5d5yheaQByfW1YMML7i5ESsY1OFORR+4tdqABt5EUrwQZCDTovXHaGVaII+5cQAr/emTDgQ58ZJz2lIukjAYyHKjxiE3mQ0Fg8Cjgy4Q2BXdDyC4qQGUTsu8wy6O7+2la2FkX3tMnqUQFumga8RbcnUazCgeEQWpHq2iyAQC7+3dRAkN2nwAAAABJRU5ErkJggg==") },
            { id: "bughunter_1", group: "Official & Special", name: "Bug Hunter", src: png("iVBORw0KGgoAAAANSUhEUgAAAB8AAAAeCAYAAADU8sWcAAAACXBIWXMAAAsTAAALEwEAmpwYAAACyElEQVRIx7WXTWgTQRTH00pV7MWPg1ZURO9+9WpNs7Pxi4JeehFBvCh+EBC91MubSWuLWD8iYhOsoFAvUap2Z2YtOQiFFikWxFsPonipVD1JPVRqfLuhuN1Mdmc37cA7hDbzm/97b978k0jUuVrfF5qIgA5D0D6MAuH0hmGxtsRKrs5icRXhLEMEm8Eo+8PgrHTiJaxfdvARu6cFVU6ooEsPQCfb7OstywZO2rATN/0aBnaDswUi6UBSwra6wYffwEZM57QWeFG9oCU87O0khy11wXGTF1HAblh03GlEQ7JsxwisiwVOSTgeGewGHXPhbsDlRLncEEf1ZBw4fs/6D6eFFIdD0cAS9sRSzdk8sdngErigd9OjV5v1U87ZtZiqp71gT/pP6isX7ElksGB/cdo9rwG/01o416QFx6YZjgo3Of2oBlcizWGfJpwNRlT9EwGPg+CmgFN6NRf0rH6T0V+GpM+CwO4DJGiXpnLo0IR/xwk4FAZerLvGSO3ejl07G3Kl/qCSKVT9SA/sPL3wIBB8VObW4KbvqrpY0G+4wQ/8/AUfjnFTsqe6UI/y+2GNlq9WCj04ODLRYf6aMxowTrOnFQbBAoBG/HNDSoDhpC72AWx6Xt3dVnYvpnfOV9fPZLh3k/f/HKPgdG0cuHLGH+R9GxD8yfcy/SYyu191UChDY8XDwUP9lEM+6bdYTkqxY6XiTT4Teh057CIS+rXgEi6qxihTXKN72m/A667NuHkuNOWye3fVIMF0L/gs0ERnEVZHen4FOxYMpheqTWHl3npVz5ivYGtU00EsaA+A50jJ07TJt7AWQVO++Twfx/inR281Gxx61XVmecOGA75GoQOKOmdiGUy8u7XAxIZ2VY3mfINkKLa7lRQUnd3v2LBaRmHMc58/xLa3uMwR2IHqL7kjWNIrqNZ0ylr7FwiaeUz9TTd8E2yl1z8XFIVbVETCLwAAAABJRU5ErkJggg==") },
            { id: "bughunter_2", group: "Official & Special", name: "Bug Hunter Level 2 (Gold)", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAADc0lEQVRYw+WXXUhTYRjHzTSsCAqCPoiKvi66K+qmyy68qSgCoS5KIhDyTMIiyi5UMOhCgtA+LAgrFCEiatmHZJ6jkhCKpG5zprhNJ9vOlhuunKbbv+fd0c2dczbPmXYRvfAw2Ht4/7/n87wnI+NfXxh9vA2BrkbYq7oxE4xgNhSBs84Gk6EYtrKcvyeMvJUwcVcwfHcS4Slg9Aliy14NmA3AQGkAzoZ9yy/ef20dzJwxKuJ8DoScgPt1HGCwXAJgZqsJQhQOLJ94V8EaCm9HTEB8D0z0AOPtkngkDFguxwGsJYBH8MMrHF6GsGesoEPfxg5nFvgK+D4DwX4J4LcPCfvMPM0EKvjgbt+1NAATxykO/zUEuF4A06IE8NOqBHA3MQAyvheuprXpifde2kB5/6E4fMYPOGoo9LMSwPiXxH1LEUWgZQ6AzMPXp+t9iULcUsySTlVfFS9AjzHxGevNuPi8eYUT+gHMXL8CYKhiDuB+HGC0NvGZ4WolgIf/DvBZOtqO26oQZ+Z4KKVgrD4OMFy54BkKv8uoBIhCCOd1hN9wVBWAFR8rQu/HOID1Rnx/8La6uFSQHdoBLIZjqgCs/VgbBjolcTYRY/VBs8DVmAJAYLNju0YA7qAqABtAbBBN2iQANhHn90aephaXauGC1umXTV0gKgCYIBvFMxMSwMQ36X97zeLiEsAdPTPAoQAIh0jsntQJbPl48rxWm7hkLzWM37JMKsJ3CnFWbPNvPrZYMYotesRZBN5o6f9yhfhAaSTagkEz9X0dq2h9wlojgD7uOOU+LAPowZgxl+hH0hRdaJUper9wD3nvl4mPo69od3Tfz6+nYdKwJABPa766+EjxavK8O0HcZIjQ7ynFs6KQR+bVL86HIbZuSfbieabse648abToIIpGoz6IJJMwepmUi5u4T+wOuGjBeoTr5FlEYwTOqRRd0RHydFrmuQPWgo2ax7ZXuKoBwA50ZcuLbjN5PybLewi93CF91zZkkncDi4T/rNqobVOZ9xfTuryIgikFAKUTK+R5f6Ai/igtcXrBJM+74IS7eZMs74bTKuKdsOXnpOH5XrKpJGH3wNe2X63qX8ny7oO5cEda3tNdL1nLwcXvTNbzFQvaLUydkJv+dwOfxcYrpcFBv26yDyR+hhVmipFbtoq8viV9cBSezPjf1h+0J0mJnP0OOgAAAABJRU5ErkJggg==") },
            { id: "early_supporter", group: "Official & Special", name: "Early Supporter", src: png("iVBORw0KGgoAAAANSUhEUgAAAB8AAAAWCAYAAAA4oUfxAAAACXBIWXMAAAsTAAALEwEAmpwYAAAECElEQVRIx72WbUwbdRzHSdQYY2aMJmrishd7Y6avdL7TNw7nC9FkKouZiTOypdlTWNUgLpkbk4RiZsYcKxXYA5tudUeIlRIwg7ZXelwf2fVBWq4FRh+Q9u56T72HQuvOu2KN0DJasuyffJP738P/8/997/f73dXUbDAwinsVJ8XDOCn0EonYUAa6ASz/3DCS177rzfV8cIMzfneCSBH7SVLYVvMghiRJj+Fp8RBOCV6cEqVySidiScHYOpbT1tE53ft/ZWC9TbkfI7ONi4vSk5sC4zT/uryIbz1o6Sbi87nL+ybzXXXS0pVPnXgKp2WnUgQpfFYdmOL3yPZmKwUXhRHs8tL1BruygVxPfYAg6EzhGinewnFpy4Zg2a73MFLIVQONLtA0aJ9Gbg5M2M7rBs2ab9rA1ua28ZYz3aZzPw1ZrgGg9ddBe99B9cVX9u4FHikLJgh+K0aKRCVAZCoe6bz0B3i4qTd0UN0lVazjWvbAca2+Qa19Z7Xdij0bQJUIG09c8lYFXH8jTpW687UanMm+JNv9twJIYCxXDrxIcC6TPRK4OpiYuWyMx6rRFWM88rm6a/taqRq7t8lJJrY4kfngsaYuVPXFxexXp64740lm1SbQGOmGfPhtwMJKVcvMCOsmWhLnrL1nTtmW5XqVlWpp1sxozv8G/pfJaX4OQVNLBhs7u3bhW2bmnu1P3upExXnnNB8rJxcqRl1hEZpEsztK4I7JWSh94UOPUiaK/D/stxxp7gkW4XcTjNUdxMf/hUnfnjOifUMJTpkboAzqDotSJXKhgq4EPuGZQYgfP3IV4da2Q+CXJ/vchagpgfWFMXYYphwKrK7+CKQ0wKefeR5R5kMwG6gYHhb7SuApUoifPf09zFzY4491fAwdVXdyhhHPRCEBUxkrEsKCir0K7BPVaYcCf+HF7fBK5GykUrg7LHSXdjVS7AjNJGNNLdccR7/uDegNsK0QNSks+SN41OQhx/7/nnVAENObyLxy3G9mlp2owBUBo5Ocrd/CRgGQvTvuF/y/wxnrgJW9s2K7qCrTYKSn5AbjWtUuSSE/l2DMyDQ23w+y/P2yedTDWYvwiSkhYUJ4WJFjmmdtfj4I+njEFRZ8cEx6omzGp3UH3sAcg7cXkox5IcWNBmcJ750QNmeAaLSSchpxZez2kOCVkyotR0gV5UbFGBTgTc4g8+y65Ua2v/0m1V4r4R31TPRmK2SEqSkAZPKbquu15WhhHff9qBThisj23VNyY8AeBHgFTu+rGE617/IPWPitgJm9Kj/MbRpqZlnAQh/b8HO6Fl48PzwsPa4H2R2Amd5ZlcbYly0W6dGKfiJozVs7SU3tvYLtmlpnzcMecvR1lGbXL5mzu597WMx/AImaFFhAzCbsAAAAAElFTkSuQmCC") },
            { id: "nitro", group: "Official & Special", name: "Discord Nitro", src: png("iVBORw0KGgoAAAANSUhEUgAAACoAAAAgCAYAAABkWOo9AAAACXBIWXMAAAsTAAALEwEAmpwYAAAEBUlEQVRYw91YWUwTQRjG8wmfTDTx3fhgvGKM8cEQE19UuhS1BOnuoqB9KAia4pl2hkI0gFbwLJ5RIRpBDlEEIYoCghiEAioKIkIFOYocKvqi40xN1y10t+t2q4mbfGmynfn/b/9//msCAv63R6OHgRQNtCE0TJALFQMMITSIplhIUVrjAo1GM01xolhRdQgDkZKgGDiCiVtVLFysjDU1MFBpkm6EafAdI4sKh/N8tygDX/mT7C+AQTUDg30iSs4Udn8+FthGMaDDBSJccesyYIfiZzcoCE7H5yxPYcv+oGjIKk4WC40TUhoWfQjtMV9EaSdvosMZOWhv0kW0eVuylEAbD6WNS3hq0BQqKnUWCRjXG51ON0PNmFbhxWu9Qa2FYZho90RF23dnoDvl9ah34BNyDH9zwwf8rrDkKdIZjnuz7DMI4VRXkJTx/tQ7LcTAIl9cl55ZiPoGP08iOBHkI46ezhOXR8OtLrc5XC/VLDzxizywyyV55lKxu/Uw4Z7+sUkY5K2xZBaIBBd8iSlNCQiJgEtVTKJBrU2MD6XhHCd51rQGW/UaXpjjCXjzXfyl3yYKNYBzqN8xzhFofzeASiobPOJFWw+3juyJ2XdahKx5pQ/pClITBdbUt3PKBz6OowdPWgSJllXbUC/veDyqbRVxPzDLLwARxkV8YSQw+C63tXYLknShrqmDWz/48SvattMilAFueiUUrDWtUNNQx4eKhrE4Kbe4BdDZW5zSnr4xVFrd6JUowVv7ELcv5USuAFFgEyVJUhRJvlKC6PKN+5zC2oY2SSQJHta94ALrQnaZZ6IsdIgTZU3rpEb7lZwHHNGaxteSiVbUPeeIZl4t9SyfBV1eXY9bMBqfkRQXcLSPeRJmsRZwRO19o6i0Sprr39gd3D5SuQRc3/zn0c7ASk/Ctu9KdwaES2lja5eEYHrjFkyRsUcE0lNisYwGGliF3F/15NXv3Dj0Bd2vaRYkea/KhhP/7/JaXtksVp0S5HT6aiGBsThp8xP+685+QaItbe/dar9+zymRBiVpmZxufybuGYeEhFqs+W5HoHfAUwn95Oby1JO5Ysm+yVlCZVUlBhwRywAkH5Jc6q0psX8YRcmW616aEtMm2VVJzeyfzW9mPCEq/hjKvV2D7L0jkwh22odRTtFjxOrTvHT7sJ5r83xolsOl5NfQSDOKO5iJTClZCKZlo5j9Z9DGrWZJE+qGLcb5yozQDDD5acj7gTu4UGXnfQYcV5Qkbh+Jt/xyi0IaFTLj+D6B4nOvNa3265WPijUuxNmgQu6IjH+zVeEH5v61Oypnx0Xmfxp8kXAWR/HHnVfsSkfOsxxPsio2iVhZQy7GyKhDLskwIjHJ9eQ/v1yS/evnJwXNABMB3GJeAAAAAElFTkSuQmCC") },

            // HypeSquad Houses (+ Pride)
            { id: "bravery", group: "HypeSquad Houses", name: "HypeSquad Bravery", src: png("iVBORw0KGgoAAAANSUhEUgAAAB4AAAAgCAYAAAAFQMh/AAAACXBIWXMAAAsTAAALEwEAmpwYAAACZElEQVRIx+1WO2gUQRge8YGKgoUWahRUEBWx0UIJKNYWgghaCRZa2VhZjuzMJlEQDIaEfZmggrjYKBY+QBBUELSwMBgQAmIKvd2ZTSQ+iGb95ojhuOzt/bterjEfDLs7szvf//xmmSfUZU+qJ20dIjnBfKle+1KnbR7dC8QLxP8H8SR6e7qFJJPgmKIQvwhsdQjzH/6ZVKiHfld8ANcftFDb+nB45eMKeN6D8as4oU48mZxN03QR7q/Rcyz0czYDV0b7MTdMJfWEfuDyqMN86/PKBjx/K1RcJtx/yR0nXerL5AJ09mdOWJXxktUA8/2Fqxohfsrq4NlqD+bfzH1fhYE9sa723esi3pSRW2I7CXWwntx470l9b9ZAS59nGUCIB8r3sVCPszZ1u8a3V4tOqJEwTBfXrw/JaGNuWhoRY9O7jki2OfLLetYA8PpWINWprLWQp8uC7mSrqRMYoIt5DG9NVTYiHuR6TZa3s4ZZ+hj2jkuFumqtHZ9kBTDIR5ejHXtbotUI640+/nlVM9LAjnaB9C1Jq1F9t0nCINV7z0r2ZhEahcL6OYzvRJE5zThPl8xII+FgUFP46GJtbh0+sRZe3icq29c5qXOlOmo0lmjxS1foLUbTcf+JeGCMgHR3Zo4cu7IDG70jWy/Vb5qh6o5/qbI6t0BMEVHzTkmN0XhTA+S2MILfRH2adcKYZ8edrAxg7T6EabQE6bM81SPBVC08f0TM5bQRD3OQsFag+ieBXOUVE7wcdy19nM0HQHykgf4Oe1a0k80nnB61GT35quY36abDx1aydsAcBAjtVZCeKbvHH3e4UOSmHyGJAAAAAElFTkSuQmCC") },
            { id: "brilliance", group: "HypeSquad Houses", name: "HypeSquad Brilliance", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAC9ElEQVRYw8VXS2gTQRheHwc9iCi+QQ+KiOhJRERvKp5EQYj4AIut/WcjeOihJDuzur346EHEowcvImoDFRQRW+OjVauiePOix94UapJNWqvo+s9sE3aT2d3Z7UYX/ksyM/9jvu//v9G0GN9kDtZVGXRUKbmCNoj2RBiDAZtCv83IMdvoWqml+TmWNVcczMhYlREnynDdnyqF5xUTDjuaNmdWzjGz/ZjZRxXH0mAoeV2j+s74WWPkmElfUsfNFUG7zCup5Pxbb+ci3PAoDed+gztOT8/C6PumcD995/VqwL1QXAh0t8l5wyhhUuc2697XducCmPC7YpDdstJ/+BcBzLDjre8qEHQnmsr0XZX3imV/iSD84vvN1A94AoA3TdT5OZXPrq9RAGwq5VlkOoX7cyUGG9DHD39Q8NTTXqWIvSH+Z9m1GNDDBPwfK5v6JpEghZsyLIi2jeU5GQCWX2WTbGxUyYDj+PtXxax7nUxmnrtP38qdSdca5Eg49Sjc8oK1lM8uwcyuh/D8XcXMbvazizwICfaSJqZaCGVs8/SWln6BAMLN456DphFkeWTTfO+6MuveFdEdBzR3nIYieFDWNxCg2z3rzsuHGXkR0RkfI0DIUNBd8t6AJXyPV7E6wEERs5iYyMHilgCtzjVivzDEhdzHED+kEBDdJNcBYbPDZvoeXHc2bA3XBZiAHVDdu5wi/RHILpSsrqWxRzpOPtx7LYIxFzhNjipQaxxpuFfVeY2SHZj1Z4XpmNGq1plVQTxtkVqMXHWsjgWBWSP3+bTjnVRpKFmwrA6mZzGExSfMbptUsFIyEuOcYW/JDsXs8dO8xze6nTvMSnHOqJn6wWYB+iqBzBrlUivBdBxppQuKBBUspCFIOEgDJBmc+2+SrC7HMYjbbQygEPlYcRtIgntVkeUhFJZVIpcGJmYeJn2Jnmn8WeXqucRZjyZ6mklaK+8TRaWO6a4p+kRnWl/FOLWcyyjs4RddnMCwMAQuVzfiP0tfEefMv45P6aSOZgK/AAAAAElFTkSuQmCC") },
            { id: "balance", group: "HypeSquad Houses", name: "HypeSquad Balance", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAACBElEQVRYw8VWPUvDQBiOCg4q4uIg6Kizi64d8mFBHRwKgqDUT9RBcBEn3f0TIi46CQ7i0rsUhw6dpCCkd9ZFBAepKA5Kje+ltU2b7+aaBEK43Hv3PO9z78cJQohHLOJliaC0EMejULwK4BWZoF+ZqrvxgFOsG2+UJCzgUZJwBI+ChCd4J0n4Bu8EicDgPEnABmttgfMgERo8DAlu4O2Q4A4ehIRC8GbVsLqIjSWKMu2CShTfSTQz20SCqFu+PYdxVtD1rlrTeQvg7ZdE8EFKv+wBB049lQCjdSfZJZIRmc3MkzoC4ytPr4G0SLMTRreEL/z7cT0O1k7Nsls3xLkmpYi6YqcGOPFuyAuKNWzRhVtMGK28Jq9X0M2bSdTUuDHNI6WojjURLaFJN8fqBP5VcCeB7o90vdsMkCigAfD6FRT6TGrZ4daYgv/X7hmBd/ym3z6LkVSh0GsNXHQoE3xiG9QELyhUXYL15VZwll0BagDSRIqn7OznnvN9iRIaspsDBcYhDfO+wT2aD0QyOmZp5feuCGs+PGUP2gFZUUpqaNRpXVLLDcK6c19nHqINl2HDRau9Og1zhAu4r7sAwWfyy20/yw447z04om+u4PVgekQbzlUSP7B671ARKyx7YruSAfh2bJdS7uBBruUdA/esmFGAO5KIEtxCIg7wRr1HaVZ2w+zxByVwLBvaYM5mAAAAAElFTkSuQmCC") },
            { id: "bravery_lgbtq", group: "HypeSquad Houses", name: "HypeSquad Bravery (Pride)", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAFcElEQVRYw73W34sbVRQH8PgDwV+IVOiLSi0WBfumCP4D+qRgBaH43lcf97GCCH0VRBC11lp329122+62m91Nk0mySTbJJplkMpOZyWQymUwmk2Sy7dSqtFQ8njv5MTe/6HapvRBYMpP5nNx7vnvi8+H6caGg/7zEwy+XBfh1VYTf1iT4fbMMC8EKXIiosBTT4OJ2DZbTOlzO1OEq24AVzoRrQhOuSxb4y21Yr3Rgo9qBzZoNAb0LAWMXgvhi6l2I4HtbeC2utmFbaUFKbsGO1NR8g/XTEu+cRvzMSh/fILgCF8IqLMaqLn4p1cOvsIaLr/KIixasuXjbxTc0GzZdvAvBBoVrFF4muAXZUnN3WMDpZd45s1KCs9clOIf4/A0FzhN8C/GENooXaLwFfsTXx/AbiIcm8DaNQ04wvQLOXBUcF1+X+3hlFN9BPEfwRg8vIS73cZXC6x4e1m2IIh7D69sVChebwAom5LmGVwCeuzPEmR6+FEc8iefex68SvIjnPsAVCifnPoHbLp5APIl4WvbwAm8CV6AKwHN35gN9PDqGZxHP7xE3KLw6imdEd9shj3iRa4DAGl4B5wKysxDCjo+qLn4x2e/4Pr5SHHQ8hQ86nuBux3eBwWOI1ihcoXA8d4JziPMFA0o53StgPqQ4E3HL1ns4N4ZXpuG7Lj6M2whuTeJsHaRszSvgfER1aHw5o9tXco27Q1zcb9Z7OFs073KcYQ/xXB3KGaoAbDqHzvpl1kiv5q2juPWpQdz2mXXI8WaSFfR3EE+X8kYf10HZ0bwCLsY1Z5j1XC/rK8XGxycBnsSmO7FWaf/50FkXmn+zvDm3uAhP8QX9EwFxsY9XdmqgpqpeAZeSujOeddx6jhRArgfk1mH89qG9Zj1TasYznPk2+SwAPIF4muBylnxzgmugJVWvgOV03ZmW9fVy+7PBPeRBAd0+ged+ZyTrVNxSkvVXtmTOQb9wsop545jIUnia4BrU4lQBmHVnRtb5k9TDyGK0W4fCeicwkXXJiuYE4wh9Lym6xOp5D6+5uJ6oghGreAUg7szMutY57htb5MHY8d8Psp6Sm9+R98bvE1j9cxfPUPg24nEVzKjiFYBxc2ZlHc9d8k1ZqVLjQFKx/khJTYfj9Jen3SNmdcFtOoKnKDxWAStCFbDKm8541jdqdnjT6Bzx45b7Ziw8829w67+edV1ktUNKtv4mdjxTQ7w+wKMVaDNUAddKTWeQ9bG4RQLmzddnAfm89XwmYz4367qSVl4b4gkVGjEVmoi3Igp0mLJXwHXZciZG6zDr9m3M+he+h1yVtHZMTVa7tSSFb/VwmymDHZK9AtaUlvPAuV7pnI2J9osPguuJ+rNKWvuWZL2HV0dw/ObQDcmjBfjVTnFPo1W2lB3Zen/mmWf198o7NXmQdTducQoP93C3gKDMDT8YaNw+gE3n39tcN+9nBfMr8i+WjqWY0b9U0rV7I1knTbfldvwIjq9Q64Z6cCLbOFrngnX7n73M9ULBSGD8DnOcelDM1PxTs07wqALtPm4HpX+7QfkUUMVPrKDe/TCi2fbEXJeouV7szXWBrTu47bdmZr2P270tt3dD4kd76mCm3H0Vp1tifK7TuDfXe3iVNN141sOk490tz9yKSG88VIwYBp5Oyq1Tg7nu/pgc4NRcJ6N1iI9l3XY7XvoBFvlnfPtdmZL5Kc51h+BFsu2DuZ6l8Clxs0PlO52gfNz3KFah0HgLf8kWBzg916fhbaYs7TKlo75HuXi+/YLI6vPjc30i60x5+WZAfcn3f61KWj+hpmr3xrPejCr3sePnfI9j6Un9XT2hVqmsG62w8oHvcS6TkV5pxJQ1K1L2k7/3+5z/AMTnruvLzbpOAAAAAElFTkSuQmCC") },
            { id: "brilliance_lgbtq", group: "HypeSquad Houses", name: "HypeSquad Brilliance (Pride)", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAE80lEQVRYw63Wy28TRxgA8G1RS1VArVSktKqE1Kq3ckX8Db1VfalVjxzaA5dKvSH1UKmo154gQKkUAhQDgcSJY+flbOJ3/Iq9tvfpfXjf60AlgoQD4uvMOnYSe+1sAiOtZHl35rcz+803H0H4bNce1k7cWmR+uL3EXwms1DN346J9LyltTaTlrQdZ2Z7Mq+nJknolWFa/f1hzThCvq92YrX50I0xfurnAPv03ygPCAeGAcJjIyPAgp8BkQYWpkgZBSoeZmgEh2nwa4q2rYc767NDwXyH26Nh07ffxWWbz1jwHGL/Ti2c9cMaEWd6CsGBDWLS3IqL9Z4hljx4IvzlFnxybqZHjYQaG4Q8LjX6ca+MR0YE5yYF5pQkLSjMRFa0PfeFjweppNHPFF77uA29swCK6orIjR5WN00Pxq5Olkd34bRcXDobXd/D5Do5+L6P/SNGWk4I54on/ExXfGZuhE118yQde9YnLDqygVYnVbUjwZtwzJtyAex24vIMv9eEWpDgT0rR5sW+rdaK9i8cG49N9uO0fR/0ytNHKMOanOy+A9/k828UDq6J0NyE2D4Wr/Xict5wka0oYX6MNyFV1yFfUURcPRKnj43PsExcn2zO/mxT5QEL5eCKrjLVx9dB4grOCq4J2KsUYTAcvVHRYL6ubFGUdJ27Nuem1i+Nlv59GM19TzuEXDK43vglSmnlQfLVum0ne+gqPkaKNcy5e28YpDcolFSoF9TsC5/Y+HC97riEGKOptPMBEVf1ghjHGvXG01/vxG2nUB/el0BhrtC724cUGVPPKZeIOyWf68Hx72aco/afdwRrh7S8idUvB+JwXXneMFdH8cneftZr+sxdeyytA5+QkgXDHCw+W3W+u9O7ZqPj4/TnZ+XtOcV528Khkv0T4tazw6L3dz7KoL8IVjBd7cCYnA5eRLOJeQmoNwN1vjk60816Ja0Ft/raz7PYFr2dyVe38IJxfk6CeEp8R91Nyq4NPurjWxulOwFkNAHijd/CIYRxD+d3Cy57VtHd77+M+uYreGIinRZCS9WfERFZ2vPAQa8b3KyzIuvNrTLB/GfZMDY1BFZWEBw5KQrAIFO1pz5nzbrTzkXrz7KDB0SzfxNeg+2jWZyuFBl8rbH/zvTioMT5JTBZxGeWJu1stIjnPUcRfCAAc8VtPBAJwZH1dvVApKs+H4GCscJcJXMNhfKYHd8/03VtNbpKrwqNT++FZSjtVKqmk+8178dQeHOxl7lsigNLhNG08GYq70d6EFcn+LyY4Pw7Ci2X9azTzDT+4RbKbFjoG3I4hFhWQvbiyjTfaOCm5GQ7igoXyu3k9ivP4dsM5vVjWrpc60T4E19s4OFF6tPvmuHoN160tP3gSrVSaxaeazmZo/Uy+rJ9BOItxqgcXBuPPHpP0J3v3Nape/eMGZFF6zVPaiyKlvnDxdb84A84i/Ud/8GThLXS4kPvhmQ5ebWc4TzwzCEfXEhNnQwPK9AXTHFlSHHk4brwCTsvmgjAydBvh0nlZsuXXgq9yYJJcF99Y5D73lUiitHYyxpvLXZzxxqs9uDgQZ+L7zry34WMY1XEX04zROjjOu7gdZVs44CDQLmwO1XD1mq/oowVK3SyV98MFFzdI7gma+WjfVnuVhpNNCdVwuIyic1KKXZMstNVaYrLewqcamnlKW+EuGSi9GpHiMb/j/g9XMw+nvYqt8QAAAABJRU5ErkJggg==") },
            { id: "balance_lgbtq", group: "HypeSquad Houses", name: "HypeSquad Balance (Pride)", src: png("iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAEN0lEQVRYw8XWS28bVRQAYIsU9rxZsAEJgcSPQIgF/wB2LLvtDpZ0gYQESKgL9i0TN+64pG36cJy4mSR+xfb4bY8975ftGduJhGhDu6Aczp3xjMeOnVeTMNJoFnNH37nnnnvPhEKnvGgaFn6P8dRSQrzJMMyl0EVeDv6Qp24mRKCTCkQzapRh4NIF4i0X31bgdlaDO6wB98qd8w8iiN/y8ALilQ48aPbgIW+fXxCTuOzgywH8EW/DqjyANXUYZeCMg/DxdcS3EM+M8fuNMR5Xh7Bu7MLjzt7ZBeHhYR9XXbwcwKUJHDbwuamfQSbGuBDA9THensQTPr4LW9oQksrg9DXh4PcRX0N8UyZbDZbzOtwtm8fD1QGkcVky0ikK08U5B48QPB3A61jtDt4/Bt6HHdGG3El2B8FvzMJLBO86eMzD9RFuzsfzWCNsy4Jys3t0EN/jkXp9pbUUjiPOSBBNKS8mcWsmzhyCF7jeizJu02q9A7WqGZkbhIcvenhaeRrNaV/cLRqVFYK3RrgyhLU5eEqZmjln5Utc77Nqo/t3vWYCVzGgVdIOBkHT9MKNFY7y8ZQKf+R0uFMyfyCDH3DWdzGx/zyOwDHxZ4WWdZVl4VWc+Y/1WgeaiLdLOgisBlKO9I5RAxvhi4txHpYCOEn7SrXzJC5Z75BxMdH6dE0b5nzcmIXjzVsZtt39hHyDz7cw7X81K6aPy3kV1B0F9IwUBRLE9XtceHEV8Q1nzV28iHjNTfsj0f7JzxTAQsIYfosV/4zg21gLHp4V+0+zgn0FAF7xxter5i8ubiCug+TjMnRSEvS2xXCIirXDBKcJvoPNZYRj2gHTDnF5sJ+Q7XeDS5ZShh9vqYOCjwt2GtP+YXBMo6G+h2nfb/m45uOmi4PF8OEQWQs6KUd8vDrGV501J3t979fpot0Rdt/PyP3nGZx5Sei9Pf2+UTauTeLqBG4zQgS8OiCFtswakQO4NjDWzb3LeL5/NWvnZET7t5xg/TzrXbOof80X9cuYdlNxcGWMbwZw73KrvReJCX23reIaIw4JY+/2qvHnG7MQMvNaTX991jsu13lTzGvLDp5FPC1DNzkHDxYZnu+Uhz/Gm3E7m7Wl9L887lHeYtXPpQLOPBfEJbC3eBqO+n8kQeD5TgVwp9qTcv/flGxfazQar837lmQR035VLKj/EFybwMWj8WAQG/ou5eGk2tMyVjvZ64JdyDYHH01/065oH/CsnpYKGkzj1knwYBC41ahkAM8JeLbzFhRbvf1Ss3vFX++S/g3Pak/Es8KDKUU8Mpq5h5POBjVsLo2qcYsrGzSmHYK4McJ7hxXcSTKBxyuVP4BjcykbMA9/qZnPCoLlutQ8XD5PPBgEdjbqMLxzXnjwbwkLjmr/H7h3AQaB+5wiOGkuxqizXQgeDAJxysO7F4n7QSDYSYlh0tNfBv8PJjrg64XHL2EAAAAASUVORK5CYII=") },

            // Server Boosting Stages (1m -> 24m+)
            { id: "boosting_1", group: "Server Boosting", name: "Server Boosting (1 Month)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAABQUlEQVRIx+2VvUrEQBSFFwQ7H8DCp7DwNWzsrOw0sogglmJlobjCooWNjcX+qLGwFBTBLopYCP6lsFCwWVhwnZnM9TizMFdCWElMBIW98LXng8k5pFTq3786zIpxVGnld8KnMARPPaFGGusYLl4wIytGABwC2NaXxYZPq1F4UrPAN2zoyWLCJzBggoNuuBNYdukNSxjML/DUHIeXZQcH+JJskZ/zaToj5mnaLDiWJzjSIQv28IGKGsvxYZXP4cvqHqFQhgh1EizZoeefd96Fe5Jw836NUKLLhXpkgSXrNrjzTlCTZxzu2NcvLMi6De68ZUG+4kG0EoI70UaDiCVptxHrvCUQ54lwx2l0y4I020h0viqCnuGOOrVSbyPW+bSUDavaVvb7bSQ6n5X5CNgkoNljG7HO52HRiNb0Vf/n9nfuE0qIdAbf1ds9AAAAAElFTkSuQmCC") },
            { id: "boosting_2", group: "Server Boosting", name: "Server Boosting (2 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAyklEQVRIx+WUPQrCQBBGUyu2gtezsNnKzT0sPYB1Ck8gBHs7XSu9gSSVzIJ+moDRGHQzu5NCHJhu9735gYmivwrE6GOOYTfwCXpQtMLikmOGUTdwZYElICqpwR8CKUk5c0VpBdeUIcH1RZJ576RRuaYc5rzFxh7fJPxOPsIPhDJDJE54iKQ13EfChnMl3gJDBrE9Vf8UrTHGQKYLDpwt2dOODW8tKeDaE+6USMC/norpPZ/wtHgje+wkKndLBOFNSQfw2k5CZ/5zcQNIIdxqKS9KjAAAAABJRU5ErkJggg==") },
            { id: "boosting_3", group: "Server Boosting", name: "Server Boosting (3 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAAA/UlEQVRIx+2UuwrCMBSGnRVXwddzcKk4KF5w8wUEFx/A0S4+gSAuCt5AF23RxUGddOuJlN9ENBgriG0qiAayJIfvOycnSSTyUwN5xNBAIhx4GlEY1EHTPaKGZDhwgwFtQKtEgd8EuiSXMzeoK+El2sJ03TvJwXdPPJkXaI8F2ZixDVqKxF8lHJqT8CLPfOHYWBEuc84lohKTC+ouUDlV3xdkWFEKJtSX8NscsjGy130eG0wwc0YegVgz/oKPCZ41eeoMggker+mSLAm3aI0y7eQ+j9Xz0IRkyeHiRUs49ZBCXN9XocK7IkbvZ6cj89cSjXCvJAS40pOgZ/514wyEwVUF84ZvuQAAAABJRU5ErkJggg==") },
            { id: "boosting_4", group: "Server Boosting", name: "Server Boosting (6 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAACE0lEQVRIx+2Vz2sTURDHCwp60LsePPlHeO5FEMUiWBFUBLGHJhb0bMCjelCoCOJNFKUVUaHXWqUKlWi1W21tsMmuJNmmyTZ2S5q89/aNX2dXss2Ch2yzxz6Yy/D2850fO/P6+nZOUgeD2IWUGsYDGsMo9iQLH/b6GT6HtAJeA3hGEveQSQDcPMTQxwG4bb5A2x5RBaNef3xwCvuQljeRkiIEj0iNMfkeL7SNVx0iL9ke6hncx4Fuy3GU4XYk6rvCQE7mUJAIbE6VMK4bkWyeE+GWHuoienk7BF+XK/gsPoXgTjOFxKL+iAnSePIHyHjwv40nkJfV/8KrXhaEAsddw6qeCu/HFxD1CLgoTXiUZbBCi6ZhCZf9y70LWGIdm/odgwU0ZlFWP9nfhMs+QqkXgTXU9YegFERWUBpf0PFmGWwH8FX1dvsCir4x3IVLb7ipArb6AU0G+zaDjEzRCLLctkCdprg8DixZg6BJBmsW/YKissO++D9CXAFxeR2VUzmUBxZ086nzLwvCAmdgRJpuiCwy6lcsgY0LlaHyye9UPG6gbWtXrQ056RZCcE4u4Y76GhlGfzh5SLua5sa56sHaYH6mdGIeW0LzcNKmzetiOlgbW1GLYK1cwv7YO8k9XzxSPb2c78wmEnVKTmCkdbjnrfr7bPHaysBiq0NgCVe8Y8m+CRfNvc4Za5zhadzA7p0nOLHzFwgFBjgkkAkvAAAAAElFTkSuQmCC") },
            { id: "boosting_5", group: "Server Boosting", name: "Server Boosting (9 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAAA/ElEQVRIx+2VzwoBURSHvYR3UMqLWCvKSrJhrJUtb2BB1ta8AaXsZafYTKKGwTTlz53xc++EEO5p5i4s5tRvMXXP992ZU2cikbD+rqAhigqbogugRww/uy3otpleJeSC4nnCA7QvZIHbOkNPjmGkZluKAF6qjCywywYOOdProws0nvnpeww24ngG2+17Z299agTPcPGsVLB2XuEmG6KsSvAJzmesRvD+We5wS8UMfsEDz0AGDySgwH0LxOAARwoPJKDA/QiO+R2s7PLRJE3TBeoOUCIIxMISi+uQ29AFNb63BvwdO6582VmZRUxIyHARfnN0nD0aiIc/vP+rKz4/kWiRAU02AAAAAElFTkSuQmCC") },
            { id: "boosting_6", group: "Server Boosting", name: "Server Boosting (12 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAACh0lEQVRIx+2U32tSYRjHZcUogoKI/of+gClRN9FVV920wdhVFKvooh9uBY6ao1ZQ1GKNRbRaNueYNBiji0HQDwh2EZRMnVqg+eOoU9kyU895zzl+e17PUTNa6UYQ1ItfX5/Xw/fzPs/7nNdg+KcG5rETM9j95wAjoht2JbkxE19bFwImE3zGI3Xr46wPvQyYBTApP94AwGiB3wj4TN3VNZu4B32iih4d4CwBNuxdH8Df5iDADGUyVI770YKbLAkzmVcAXA61uD4ADC3l+SU2w6acxB0pUDbnuk+aVmuQSWUFTvk6nGhtzHwC2zHGLBhi7nJJKsZcAyS/BCyRZks1CNdTiqfULKZkB+awa23AXeaqM+XiB3ubtEDGEZqLZBalLKZ/gPB4lNYfyO61AU7q8ytSsWo+zrQdB0nLMqCQyaqixTH6L0/xCzK1ytr5XJUK5LHj12WyiYdxQdIAl/WyZMlUJrM408wzFNMHAn1d0p+9KJVgFw81dhZj4qNqFs9odzna5ScyCpPy9FskWFgvXeW5h9K9prpJHswJX47HkeoMQPUWgIReIp5NiEAuMnVQPEzAYRZuul2zPcJivN0DLmR0cw4J6mfy/rt3wq689UZhcgvY1wzAUwGUqOb5kTQyx4JUFjKfIy3UAd65YzjlieJc4wCzsFQBxDu0OdHhrdWcd42thMJzIP1ajbpc2BaJYKsnhqOLsQaukc9mwV8F6Fru+lCizpKrEIuM/DyQeqMmQiFscQKt7ijOemM4+PsMzsc+lk07/Vg9HUl/taZvoR2bqq08Kr6CVWIYlPmV4aXynCDzMw2XKNefvJEfSF2rmP60nflF+IR1Y4L1egTsJ8ABw//x141v/5ni4B3NPlgAAAAASUVORK5CYII=") },
            { id: "boosting_7", group: "Server Boosting", name: "Server Boosting (15 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAABx0lEQVRIx+WWPU/CQBjHGZw0DibGxDj7EcDBL+Bg4mRMdFNjHNQECMRJopOTg4OJi4uLiYvOGl9w0cH4AgpY8AUECqKAmNgrPf/eAW2suMh10iZPmrtefr/nubtea7P9qwtutGAFHWKQkH0JYfsmi1VTvw/NcJM9bNMi1tEpIphB2AEmmK2Du1XgABCS4Nrej6uebiYZqIPrAlGJac5d5NCA+4iMXY0aki1aaHhN6jKfI1lESBQSSWCXasKVwKW6vsBlRJQobgkqca+m4WeV7DDBGgUWyvONCLyG4IIcG/A4a6sfQFpLwFt7zsaKCQLKqQle0Kp9bisFX+FcFlPD1gki6qUJ/szub2wHWSYo0TzyNXiO3TUmi6pXlgg+nAqfDskETzDouXIiJCBTxfniaBLyUAiZsQiFrOYMuETu2NbNVBLwVASuXwteJ5Lt2RHpJTUYBI8nZ4wiRlI1uMzh74tlPPhpBh60NvQ2lybTHdnhm4IuyYyzSnxVOA9lgRyHJEwLnUffK+Hg0nIZ4RB9jwbQy8cEHrEZTGDDEkk1e3LEp+XyAW3BOPos+ZrpEh3O+xjcIZT5T2vCj3C9vQ80ncXR9bd/FD4BHXSI+2/+0AgAAAAASUVORK5CYII=") },
            { id: "boosting_8", group: "Server Boosting", name: "Server Boosting (18 Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAACfElEQVRIx+2VT0gUURzHBYMiokMnO9StS7cOZqfASyAEnewPYQWh0h8CXYXAwJthUBB0CYKiDpWJ4CHpkH8qUbQs3d3ZP/6ZmXZnZ2Vctt1a9b2Z9/r226H9R4ecjS7Rgy8Dvxm+n9+fee/V1PxfXhfC9XcQqX9Bul8Rb0YtOu1LeCKf4S62/wngGiKHQYDrxViH0wifPU8CJgCMSI5HuFEdIFR/HErDAYKcQOfGPsr6sWtcUB5Q0JBcxQOn0TvkMnbBx2+SWMmcC9zibzAokhgvg4yRnoppPETd1sy7nGNkZlZk3cPmMcUjUDlcTdoGhmWuoppXUuKeaP09wMf7y8yTGGTvsfLTuFwa4xh1ZjACB8PfgT4nX2W/N0DAtn4xzstyZiGhUt5rWBZj6Cq20SNA4ekK4zjX4MhZMraxKd9CZ1mE+XLZnKoE6CyDdZHvNIPAHBL2EsU3kKXYVxjVA8I8hbSYdFshpe62Jg9MiTlqkUkyoMvx6gFZ6SfzLD1HaagMph2GkAsUW3cr0ljOrbJagNRpgDpLQecWmHxNxgK2/Ii4bRbn4qcfwSuAX81g7ewSVk9HRK7PCpBtltqhUAULFUN/yWbRbX/2BMi1W63JUyFpNgdR0FrL8jc+lFGLxlM8ih77U8E4NiEhu6kq2qRb2s25Nmtv+pw6nTypoARSkG7XTDou3rnHRilrps7IQOY29ng+k7Jt8YZUi7pSXk3RmDaXNimMRT96898qcTQFDAwEE9jvHXTR7LDORDeLgE47Ap/TFDRxMKihLhTHkcUUdisGDg0AtdUd4+e1HV8uxJ6T+RX0Ylv5u0Ac0Q8J7Pxrt6ASw9F/947/AS8mRfT/LJsXAAAAAElFTkSuQmCC") },
            { id: "boosting_9", group: "Server Boosting", name: "Server Boosting (24+ Months)", src: png("iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAAsTAAALEwEAmpwYAAACV0lEQVRIx+2VTWgTQRTHU/RgtAcVBc9C72LYtFCtItZeRPFQD6Kg+HHwYHU3Fj2VilKh1A8Q7aFpIVUEiR8gHhQUESmCHrTdmmhNkE0TKohSbJrszk7+vpltNmyrTSI5eOjAH5bZ2d//zXszb32+pfHfDIw3NuCjshtxZT8+b1pfe4N3gZWIB7OIBQ2gfZmc68I6nM5t9OjUdIP7PIjNeGBtkxrCisUN4oFmgr8mk7fQlQ0Is514whl6GKBZUgU1j+8Hk5g58c2Ze0RKmMAzWhPlKfTB/3eDuajl8zC24ym38RLAcxKZSPihJDLtutSv41OOgYCLdUJRnkEvVi2+Ex/qcJOPYMBOuOpnE+zabMq8NfNTKpKdtt9bOT5sfvWsE+rjl8rXI2QeKKbF1RB3ohwhZUkTpAvMu0YzMziDtZUVXbPueT6+YnvhInWheUGE8vsqP1UqnSDNnHI/7mIluNjJ/cK86K1w9Uc3lN/rgXwoOPA3pFceg0mcw5p/ux+addsF3eUOPEe6YxfzXoDK2qqCjqXRTNolDTqwmkCGhEVsBx4jnXcLe6PqqPVJHCFppXqwVhnpoO3AH8+lR7WSOIn6ysFpbBFgw4CfMMvHUugYTaPVMbEGcJagL+hNhFKlmpxMWkqdIHixrMFoBgFKzVFdR70wIbPDIl0SQJGSyRc8pOivi/ybvXKeGiM1yH4So1ZzGUaTv3wNDBwjcOfCgrMdCBO8myXoQvmLLQaxxj1k8AOflBbAV1fRTsbT2PrHU3XVjqLTalowH1PaatPWqVct/T1rOn4DMP+HHYO6TVkAAAAASUVORK5CYII=") }
        ];
        const BADGE_MAP = new Map(BADGES.map(b => [b.id, b]));
        const BADGE_BY_NAME = new Map(BADGES.map(b => [b.name, b]));
        const BADGE_GROUPS = ["Official & Special", "HypeSquad Houses", "Server Boosting"];
        const BADGE_ALIAS = {
            hypesquad_bravery: "bravery",
            hypesquad_brilliance: "brilliance",
            hypesquad_balance: "balance",
            bug_hunter_1: "bughunter_1",
            bug_hunter_2: "bughunter_2",
            early_developer: "developer",
            active_developer: "developer",
            boost_1: "boosting_1",
            boost_2: "boosting_2",
            boost_3: "boosting_3",
            boost_6: "boosting_4",
            boost_9: "boosting_5",
            boost_12: "boosting_6",
            boost_15: "boosting_7",
            boost_18: "boosting_8",
            boost_24: "boosting_9"
        };
        const normBadges = list => [...new Set((Array.isArray(list) ? list : []).map(b => BADGE_ALIAS[b] || b).filter(b => BADGE_MAP.has(b)))];

        api.addStyle(`
        .bcp-badges-row{display:inline-flex!important;flex-wrap:wrap;align-items:center;gap:3px;margin:6px 0 2px;padding:3px 6px;border-radius:8px;
            width:fit-content;max-width:100%;position:relative;z-index:2;box-sizing:border-box;
            background:rgba(17,18,22,.58);border:1px solid rgba(255,255,255,.08)}
        .bcp-badge-item{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;min-width:20px;flex:none;cursor:default;
            transition:transform .12s ease}
        .bcp-badge-item:hover{transform:scale(1.12)}
        .bcp-badge-item img{width:18px;height:18px;min-width:18px;object-fit:contain;display:block;pointer-events:none}

        .bcp-ed-card,#blxstncord-panel .bcp-ed-card{margin:10px 0;padding:14px 15px;border-radius:12px;
            background:linear-gradient(180deg,color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 7%,var(--background-surface-high,var(--ig-panel,#111622))),var(--background-surface-high,var(--ig-panel,#111622)));
            border:1px solid color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 28%,var(--border-subtle,rgba(255,255,255,.1)));
            box-shadow:0 6px 20px rgba(0,0,0,.22);
            color:var(--text-default,var(--ig-feature,#dbdee1));font-family:var(--font-primary,"gg sans",sans-serif)}
        .bcp-ed-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap}
        .bcp-ed-title{font-size:13.5px;font-weight:700;color:var(--header-primary,var(--ig-bright,#f1f6ff));display:flex;align-items:center;gap:8px}
        .bcp-ed-tag{font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;letter-spacing:.04em;text-transform:uppercase;
            color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)));background:color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 16%,transparent);
            border:1px solid color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 28%,transparent)}
        .bcp-ed-preview{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:8px 0 10px;padding:9px 11px;border-radius:10px;
            background:rgba(0,0,0,.26);border:1px solid rgba(255,255,255,.08)}
        .bcp-ed-pv-user{display:flex;align-items:center;gap:7px;min-width:0}
        .bcp-ed-pv-at{font-size:13px;font-weight:700;color:var(--header-primary,var(--ig-bright,#fff));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}
        .bcp-ed-pv-at.empty{color:var(--text-muted,#949ba4);font-weight:500}
        .bcp-ed-pv-count{font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:99px;
            color:var(--text-muted,#a6b0c3);background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08)}
        .bcp-ed-pv-badges{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;min-height:22px}
        .bcp-ed-pv-badges img{width:18px;height:18px;object-fit:contain;display:block;cursor:pointer;transition:transform .12s ease}
        .bcp-ed-pv-badges img:hover{transform:scale(1.18)}
        .bcp-ed-pv-none{font-size:11px;color:var(--text-muted,#7f8899)}

        .bcp-ed-sec{margin-top:10px}
        .bcp-ed-sec-h{display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;
            color:var(--text-muted,#949ba4);margin-bottom:6px;padding-left:2px}
        .bcp-ed-grid,#blxstncord-panel .bcp-ed-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(42px,1fr));gap:6px}
        .bcp-ed-card button.bcp-ed-b,#blxstncord-panel .bcp-ed-card button.bcp-ed-b{
            position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:40px;border-radius:9px;cursor:pointer;
            background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);box-sizing:border-box;
            transition:transform .14s ease,border-color .14s ease,background .14s ease,box-shadow .14s ease}
        .bcp-ed-card button.bcp-ed-b:hover,#blxstncord-panel .bcp-ed-card button.bcp-ed-b:hover{
            transform:translateY(-2px);background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.26)}
        .bcp-ed-card button.bcp-ed-b.on,#blxstncord-panel .bcp-ed-card button.bcp-ed-b.on{
            background:color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 20%,rgba(255,255,255,.04));
            border-color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)));
            box-shadow:0 0 12px color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 26%,transparent)}
        .bcp-ed-card button.bcp-ed-b.on::after,#blxstncord-panel .bcp-ed-card button.bcp-ed-b.on::after{
            content:"";position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;
            background:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)));
            box-shadow:0 0 5px var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)))}
        .bcp-ed-b img{width:22px;height:22px;object-fit:contain;display:block;pointer-events:none;transition:transform .14s ease}
        .bcp-ed-card button.bcp-ed-b:hover img{transform:scale(1.1)}
        .bcp-ed-hover{margin-top:8px;font-size:11px;color:var(--text-muted,#9ba5b8);min-height:15px}
        .bcp-ed-hover b{color:var(--header-primary,var(--ig-bright,#f1f6ff));font-weight:700}

        .bcp-ed-in-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:6px 0}
        .bcp-ed-in{flex:1;min-width:160px;height:35px;padding:0 11px;border-radius:9px;outline:none;font:600 13px var(--font-primary,sans-serif);
            color:var(--header-primary,var(--ig-bright,#fff));background:var(--input-background,var(--ig-input,rgba(0,0,0,.32)));
            border:1px solid var(--border-normal,var(--ig-input-border,rgba(255,255,255,.14)))}
        .bcp-ed-in:focus{border-color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)))}
        .bcp-ed-card button.bcp-ed-btn,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn{
            display:inline-flex;align-items:center;justify-content:center;height:33px;padding:0 13px;border-radius:9px;border:none;cursor:pointer;
            font:700 12px var(--font-primary,sans-serif);color:#fff;background:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#5865f2)));
            transition:filter .14s,transform .1s}
        .bcp-ed-card button.bcp-ed-btn:hover,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn:hover{filter:brightness(1.1)}
        .bcp-ed-card button.bcp-ed-btn:active,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn:active{transform:scale(.97)}
        .bcp-ed-card button.bcp-ed-btn.ghost,#blxstncord-panel .bcp-ed-card button.bcp-ed-btn.ghost{
            background:rgba(255,255,255,.08);color:var(--text-default,var(--ig-feature,#dbdee1))}
        .bcp-ed-status{font-size:11.5px;min-height:16px;margin-top:4px;color:var(--text-muted,#949ba4)}
        .bcp-ed-status.ok{color:var(--status-positive,#67d691)}
        .bcp-ed-status.bad{color:var(--status-danger,#f0757c)}

        .bcp-ed-pv-av-wrap{position:relative;width:40px;height:40px;flex:none;display:flex;align-items:center;justify-content:center}
        .bcp-ed-pv-av{width:32px;height:32px;border-radius:50%;object-fit:cover;display:block;background:rgba(255,255,255,.08)}
        .bcp-ed-pv-deco{position:absolute;inset:0;width:40px;height:40px;object-fit:contain;pointer-events:none;z-index:2}
        .bcp-ed-tabs{display:flex;gap:6px;margin:8px 0}
        .bcp-ed-card button.bcp-ed-tab,#blxstncord-panel .bcp-ed-card button.bcp-ed-tab{
            flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 10px;border-radius:8px;cursor:pointer;
            font:700 11.5px var(--font-primary,sans-serif);color:var(--text-muted,#a6b0c3);
            background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);transition:all .14s ease}
        .bcp-ed-card button.bcp-ed-tab.on,#blxstncord-panel .bcp-ed-card button.bcp-ed-tab.on{
            color:#fff;background:color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#5865f2))) 24%,rgba(255,255,255,.06));
            border-color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#5865f2)))}
        .bcp-deco-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0}
        .bcp-deco-cats{display:flex;gap:5px;flex-wrap:nowrap;overflow-x:auto;padding:2px 0 6px;scrollbar-width:thin}
        .bcp-ed-card button.bcp-deco-cat,#blxstncord-panel .bcp-ed-card button.bcp-deco-cat{
            flex:none;height:24px;padding:0 9px;border-radius:99px;cursor:pointer;font:600 11px var(--font-primary,sans-serif);
            color:var(--text-muted,#a6b0c3);background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);white-space:nowrap}
        .bcp-ed-card button.bcp-deco-cat.on,#blxstncord-panel .bcp-ed-card button.bcp-deco-cat.on{
            color:#fff;background:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#5865f2)));border-color:transparent}
        .bcp-deco-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:7px;max-height:256px;overflow-y:auto;padding:3px 2px}
        .bcp-ed-card button.bcp-deco-tile,#blxstncord-panel .bcp-ed-card button.bcp-deco-tile{
            position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:56px;border-radius:10px;cursor:pointer;
            background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);box-sizing:border-box;
            transition:transform .13s ease,border-color .13s ease,background .13s ease,box-shadow .13s ease}
        .bcp-ed-card button.bcp-deco-tile:hover,#blxstncord-panel .bcp-ed-card button.bcp-deco-tile:hover{
            transform:translateY(-2px);background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.28)}
        .bcp-ed-card button.bcp-deco-tile.on,#blxstncord-panel .bcp-ed-card button.bcp-deco-tile.on{
            background:color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 22%,rgba(255,255,255,.05));
            border-color:var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea)));
            box-shadow:0 0 12px color-mix(in srgb,var(--bc-user-accent,var(--ig-accent,var(--brand-500,#9dbfea))) 30%,transparent)}
        .bcp-deco-tile-av{width:32px;height:32px;border-radius:50%;object-fit:cover;opacity:.82;pointer-events:none}
        .bcp-deco-tile-fg{position:absolute;width:44px;height:44px;object-fit:contain;pointer-events:none}
        .bcp-deco-empty{padding:18px 10px;text-align:center;font-size:12px;color:var(--text-muted,#949ba4);background:rgba(0,0,0,.18);border-radius:9px}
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
                const deco = d && d.decoration && d.decoration.asset
                    ? { asset: String(d.decoration.asset), skuId: String(d.decoration.skuId || "0"), name: String(d.decoration.name || "") }
                    : null;
                return d && typeof d === "object"
                    ? { handle: String(d.handle || ""), displayName: String(d.displayName || ""), badges: normBadges(d.badges), decoration: deco }
                    : { handle: "", displayName: "", badges: [], decoration: null };
            } catch { return { handle: "", displayName: "", badges: [], decoration: null }; }
        };
        const writeLocalSelf = prof => {
            try {
                const deco = prof.decoration && prof.decoration.asset
                    ? { asset: String(prof.decoration.asset), skuId: String(prof.decoration.skuId || "0"), name: String(prof.decoration.name || "") }
                    : null;
                localStorage.setItem(SELF_CACHE_KEY, JSON.stringify({
                    handle: prof.handle || "",
                    displayName: prof.displayName || "",
                    badges: normBadges(prof.badges),
                    decoration: deco
                }));
            } catch { }
        };

        const getAllProfiles = () => {
            const reg = (window.__beecordRanks && window.__beecordRanks.customProfiles) || {};
            const me = myId();
            const out = Object.assign({}, reg);
            const loc = readLocalSelf();
            if (me) {
                if (!out[me] && (loc.handle || loc.displayName || loc.badges.length || loc.decoration)) out[me] = loc;
                else if (loc.displayName) out[me] = Object.assign({}, out[me], { displayName: loc.displayName });
            }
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

        const saveRemoteProfile = (handle, badges, decoration) => new Promise(resolve => {
            const uid = myId();
            if (!uid) { resolve({ ok: false, error: "Log into Discord first" }); return; }
            const cleanHandle = String(handle || "").trim().replace(/^@+/, "");
            const cleanBadges = normBadges(badges);
            const cleanDeco = decoration && decoration.asset
                ? { asset: String(decoration.asset).trim(), skuId: String(decoration.skuId || "0").trim(), name: String(decoration.name || "").trim().slice(0, 64) }
                : null;
            if (cleanHandle && (!HANDLE_RE.test(cleanHandle) || cleanHandle.includes(".."))) {
                resolve({ ok: false, error: "Username must be 1–24 chars (a-z, 0-9, _, .)" });
                return;
            }
            if (cleanHandle && findLocalOwner(cleanHandle, uid)) {
                resolve({ ok: false, error: 'Username "' + cleanHandle + '" is already taken.' });
                return;
            }
            const reqId = "ps_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
            const timer = setTimeout(() => {
                if (bcpSavePending.has(reqId)) { bcpSavePending.delete(reqId); resolve({ ok: false, status: 0, error: "Server timeout — quit Discord completely (tray) & reopen to update loader.js" }); }
            }, 6000);
            bcpSavePending.set(reqId, res => { clearTimeout(timer); resolve(res); });
            console.log("[beecord] cmd:bc:profile-save:" + JSON.stringify({ reqId, userId: uid, handle: cleanHandle, badges: cleanBadges, decoration: cleanDeco }));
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

        const PROF_SEL = [
            '[class*="user-profile-popout"]', '[class*="user-profile-modal"]', '[class*="user-profile-sidebar"]',
            '[class*="accountProfilePopout"]', '[class*="accountProfileCard"]',
            '[class*="userPopout"]', '[class*="userProfileOuter"]', '[class*="userProfileInner"]',
            '[class*="userProfileModal"]', '[class*="userProfileDialog"]',
            '[class*="profilePanel"]', '[class*="profileCard"]', '[class*="profileCustomization"]'
        ].join(", ");
        const ROW_SEL = '[class*="profileBadges"], [class*="userBadges"], [class*="badgeList"], [aria-label*="User Badges" i], [aria-label*="Badges" i], [aria-label*="Odznaki" i]';

        const profileOwnerId = prof => {
            let uid = ownerId(prof);
            if (uid) return uid;
            const probe = prof.querySelectorAll('[class*="userTagUsername_"], [class*="nickname_"], [class*="displayName_"], [class*="userText_"], [class*="tags_"], [class*="body_"], [class*="header_"], [class*="avatar_"]');
            for (let i = 0; i < probe.length && i < 8; i++) {
                uid = ownerId(probe[i]);
                if (uid) return uid;
            }
            const img = prof.querySelector('img[src*="/avatars/"], img[src*="/banners/"]');
            const m = img && /\/(?:avatars|banners)\/(\d{17,20})\//.exec(img.src || "");
            if (m && SNOW.test(m[1])) return m[1];
            if (prof.matches && prof.matches('[class*="accountProfilePopout"], [class*="accountProfileCard"], [class*="profileCustomization"]')) return myId();
            return null;
        };

        const findNativeBadgeRow = prof => {
            for (const cand of prof.querySelectorAll(ROW_SEL)) {
                if (cand.offsetParent !== null || cand.children.length > 0) return cand;
            }
            const badgeImg = prof.querySelector('img[class*="profileBadge"]');
            if (badgeImg) {
                const r = badgeImg.closest('[class*="profileBadges"], [class*="badgeList"], [class*="container_"]') || badgeImg.parentElement?.parentElement;
                if (r && prof.contains(r)) return r;
            }
            return null;
        };

        const swapNativeBadgeIcons = (scope, wantBadges) => {
            if (!scope) return 0;
            let count = 0;
            const els = scope.querySelectorAll('a[href*="#bcp-"], [data-bcp-native-id], [aria-label]');
            for (const el of els) {
                let id = el.getAttribute("data-bcp-native-id");
                if (!id) {
                    const href = el.getAttribute("href") || "";
                    const m = /#bcp-([a-z0-9_]+)$/i.exec(href);
                    if (m && BADGE_MAP.has(m[1])) id = m[1];
                }
                if (!id) {
                    const lbl = el.getAttribute("aria-label") || "";
                    const byName = BADGE_BY_NAME.get(lbl);
                    if (byName && wantBadges.includes(byName.id)) id = byName.id;
                }
                if (!id) continue;
                const info = BADGE_MAP.get(id);
                if (!info) continue;
                count++;
                el.setAttribute("data-bcp-native-id", id);
                if (el.tagName === "A") {
                    el.removeAttribute("href");
                    if (!el.dataset.bcpClickBound) {
                        el.dataset.bcpClickBound = "1";
                        el.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); });
                    }
                }
                const img = el.matches("img") ? el : el.querySelector("img");
                if (img) {
                    img.removeAttribute("srcset");
                    if (img.src !== info.src) img.src = info.src;
                    img.alt = info.name;
                    img.style.objectFit = "contain";
                    img.draggable = false;
                }
            }
            return count;
        };

        const ensureProfileBadgeRow = (prof, rawBadges) => {
            const wantBadges = normBadges(rawBadges);
            const nativeCount = swapNativeBadgeIcons(prof, wantBadges);
            let row = findNativeBadgeRow(prof);
            if (row) {
                for (const fb of prof.querySelectorAll(".bcp-badges-row")) fb.remove();
                if (nativeCount > 0) {
                    for (const old of row.querySelectorAll("[data-bcp-badge]")) old.remove();
                    row.removeAttribute("data-bcp-sig");
                    return;
                }
            } else if (!wantBadges.length) {
                for (const fb of prof.querySelectorAll(".bcp-badges-row")) fb.remove();
                return;
            } else {
                row = prof.querySelector(".bcp-badges-row");
                if (!row) {
                    // Place cleanly below the entire username + rank tag row (never between @username and rank pill)
                    const tagsRow = prof.querySelector('[class*="tags_"], [class*="usernameRow_"]');
                    if (tagsRow && tagsRow.parentElement) {
                        row = h("div", { class: "bcp-badges-row" });
                        tagsRow.insertAdjacentElement("afterend", row);
                    } else {
                        const anchor = prof.querySelector('[class*="userText_"], [class*="userInfo_"], [class*="headerTop_"], [class*="headerInner_"], [class*="body_"]')
                            || prof.querySelector('[class*="userTag_"], [class*="nickname_"]')?.parentElement;
                        if (anchor) {
                            row = h("div", { class: "bcp-badges-row" });
                            anchor.append(row);
                        }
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

        // ---------- Discord decorations extractor & UserStore patch ----------
        let authToken = null;
        const captureHdr = h => {
            try {
                if (!h) return;
                let a = typeof h.get === "function" ? h.get("authorization") : null;
                if (!a && Array.isArray(h)) { const p = h.find(x => x && String(x[0]).toLowerCase() === "authorization"); a = p && p[1]; }
                if (!a && typeof h === "object") { for (const k of Object.keys(h)) if (k.toLowerCase() === "authorization") { a = h[k]; break; } }
                if (typeof a === "string" && a.length > 20 && !/^(bot|bearer)\s/i.test(a)) authToken = a;
            } catch { }
        };
        api.patch(window, "fetch", orig => function (input, init) {
            captureHdr(init && init.headers);
            return orig.call(this, input, init);
        });
        api.patch(XMLHttpRequest.prototype, "setRequestHeader", orig => function (k, v) {
            if (String(k).toLowerCase() === "authorization") captureHdr({ authorization: v });
            return orig.call(this, k, v);
        });

        const getToken = () => {
            if (authToken) return authToken;
            try {
                const AS = api.stores.get("AuthenticationStore");
                const t = AS && AS.getToken && AS.getToken();
                if (typeof t === "string" && t.length > 20) { authToken = t; return t; }
            } catch { }
            try {
                const raw = localStorage.getItem("token");
                if (raw) { const t = JSON.parse(raw); if (typeof t === "string" && t.length > 20) { authToken = t; return t; } }
            } catch { }
            return null;
        };

        let cachedCatalog = null;
        const loadCachedDecos = () => {
            if (cachedCatalog) return cachedCatalog;
            try {
                const raw = localStorage.getItem(DECO_CACHE_KEY);
                const d = raw ? JSON.parse(raw) : null;
                if (d && Array.isArray(d.items)) { cachedCatalog = d; return d; }
            } catch { }
            cachedCatalog = { at: 0, items: [] };
            return cachedCatalog;
        };
        const saveCachedDecos = items => {
            cachedCatalog = { at: Date.now(), items };
            try { localStorage.setItem(DECO_CACHE_KEY, JSON.stringify(cachedCatalog)); } catch { }
        };

        const DECO_ASSET_RE = /^[a-zA-Z0-9_.-]{6,96}$/;
        const collectIntoMap = (root, outMap, defaultCat) => {
            const seen = new Set();
            const walk = (node, catName, prodName, skuHint, depth) => {
                if (!node || depth > 9 || typeof node !== "object" || node.nodeType) return;
                if (seen.has(node)) return;
                seen.add(node);

                if (node instanceof Map || node instanceof Set) {
                    for (const v of node.values()) walk(v, catName, prodName, skuHint, depth + 1);
                    return;
                }
                if (Array.isArray(node)) {
                    for (const v of node) walk(v, catName, prodName, skuHint, depth + 1);
                    return;
                }

                const nextCat = (typeof node.category_name === "string" && node.category_name)
                    || (node.products || node.items || node.store_listing_id ? (typeof node.name === "string" && !node.sku_id ? node.name : null) : null)
                    || (Array.isArray(node.products) && typeof node.name === "string" ? node.name : null)
                    || catName;
                const nextProd = (node.sku_id || node.skuId) && typeof node.name === "string" ? node.name : prodName;
                const nextSku = String(node.sku_id || node.skuId || skuHint || "");

                // Direct avatarDecorationData shape (from UserStore / profiles)
                if (node.avatarDecorationData && typeof node.avatarDecorationData === "object") {
                    const ad = node.avatarDecorationData;
                    if (typeof ad.asset === "string" && DECO_ASSET_RE.test(ad.asset) && !outMap.has(ad.asset)) {
                        outMap.set(ad.asset, {
                            asset: ad.asset,
                            skuId: String(ad.skuId || ad.sku_id || "0"),
                            name: String(node.globalName || node.username ? `${node.globalName || node.username}'s Frame` : ad.asset),
                            category: "In Discord"
                        });
                    }
                }

                // Collectibles item shape (type === 0 -> Avatar Decoration)
                const isExplicitDeco = node.type === 0 || node.collectible_type === 0 || node.collectibleType === 0;
                const isImplicitDeco = node.type === undefined && typeof node.asset === "string" && typeof node.label === "string" && !node.effects && !node.palette;
                if ((isExplicitDeco || isImplicitDeco) && typeof node.asset === "string" && DECO_ASSET_RE.test(node.asset)) {
                    const name = String(node.label || nextProd || nextCat || node.asset).slice(0, 64);
                    const prev = outMap.get(node.asset);
                    if (!prev || prev.category === "In Discord") {
                        outMap.set(node.asset, {
                            asset: node.asset,
                            skuId: /^\d+$/.test(nextSku) ? nextSku : (prev ? prev.skuId : "0"),
                            name,
                            category: String(nextCat || defaultCat || "Shop").slice(0, 40)
                        });
                    }
                }

                for (const k of Object.keys(node)) {
                    if (k === "parent" || k === "_dispatcher") continue;
                    let v; try { v = node[k]; } catch { continue; }
                    if (v && typeof v === "object") walk(v, nextCat, nextProd, nextSku, depth + 1);
                }
            };
            walk(root, defaultCat || "Shop", "", "", 0);
        };

        const harvestLocalDecorations = outMap => {
            try {
                for (const sn of api.stores.names()) {
                    if (/collectible|shop|decor|storefront|purchase/i.test(sn)) {
                        const st = api.stores.get(sn);
                        if (!st) continue;
                        try { collectIntoMap(st, outMap, "Shop"); } catch { }
                        try { if (typeof st.getCategories === "function") collectIntoMap(st.getCategories(), outMap, "Shop"); } catch { }
                        try { if (typeof st.getProducts === "function") collectIntoMap(st.getProducts(), outMap, "Shop"); } catch { }
                    }
                }
            } catch { }
            try {
                const US = api.stores.get("UserStore");
                const users = US && US.getUsers && US.getUsers();
                if (users && typeof users === "object") collectIntoMap(Object.values(users), outMap, "In Discord");
            } catch { }
        };

        let decoFetchInFlight = null;
        const extractDiscordDecorations = async (force = false) => {
            const cached = loadCachedDecos();
            const map = new Map();
            for (const it of cached.items) if (it && it.asset && DECO_ASSET_RE.test(it.asset)) map.set(it.asset, it);
            harvestLocalDecorations(map);

            const stale = !cached.at || Date.now() - cached.at > 6 * 3600 * 1000 || map.size < 20;
            if (!force && !stale) {
                const list = [...map.values()];
                if (list.length > cached.items.length) saveCachedDecos(list);
                return list;
            }
            if (decoFetchInFlight) return decoFetchInFlight;

            decoFetchInFlight = (async () => {
                let RestAPI = null;
                try {
                    RestAPI = api.webpack.find(o => o && typeof o.get === "function" && typeof o.post === "function" && typeof o.patch === "function" && typeof o.del === "function");
                } catch { }
                const tok = getToken();
                const fetchEp = async (path, query) => {
                    if (RestAPI) {
                        try {
                            const r = await RestAPI.get({ url: path, query });
                            if (r && (r.body || r.text)) return r.body || JSON.parse(r.text);
                        } catch { }
                    }
                    if (tok) {
                        try {
                            const qs = query ? ("?" + new URLSearchParams(query).toString()) : "";
                            const r = await fetch("https://discord.com/api/v9" + path + qs, { headers: { Authorization: tok } });
                            if (r.ok) return await r.json();
                        } catch { }
                    }
                    return null;
                };

                const payloads = await Promise.all([
                    fetchEp("/collectibles-categories", { include_bundles: "true", variants_return_style: "1" }),
                    fetchEp("/collectibles-categories/v2", { include_bundles: "true" }),
                    fetchEp("/users/@me/collectibles-purchases", null)
                ]);
                for (const body of payloads) {
                    if (body) collectIntoMap(body, map, "Shop");
                }
                const list = [...map.values()];
                saveCachedDecos(list);
                return list;
            })().finally(() => { decoFetchInFlight = null; });

            return decoFetchInFlight;
        };

        // ---------- UserStore username, displayName & avatar decoration injection ----------
        const origUserMap = new WeakMap();
        const overrodeHandle = new WeakSet();
        const overrodeGlobal = new WeakSet();
        const touchedUsers = new Set();
        let decoUserPatched = false;

        const setUserProp = (u, k, val) => {
            if (u[k] === val) return false;
            try { u[k] = val; return true; } catch {
                try { Object.defineProperty(u, k, { value: val, configurable: true, writable: true, enumerable: true }); return true; } catch { return false; }
            }
        };

        const ensureOrig = u => {
            if (!origUserMap.has(u)) {
                origUserMap.set(u, {
                    username: u.username,
                    globalName: u.globalName,
                    avatarDecorationData: u.avatarDecorationData === undefined ? null : u.avatarDecorationData
                });
            }
            return origUserMap.get(u);
        };

        const origGlobalOf = uid => {
            if (!uid) return "";
            try {
                const US = api.stores.get("UserStore");
                const u = US && US.getUser && US.getUser(uid);
                if (!u) return "";
                const o = origUserMap.get(u);
                if (overrodeGlobal.has(u) && o) return String(o.globalName || "");
                return String(u.globalName || "");
            } catch { return ""; }
        };

        const syncUserDeco = (user, profiles, enabled) => {
            if (!user || !user.id) return false;
            const uid = String(user.id);
            const orig = ensureOrig(user);
            touchedUsers.add(user);
            const p = profiles[uid];
            let changed = false;

            // Username (client-sided claimed @handle)
            if (enabled !== null && p && p.handle) {
                if (!overrodeHandle.has(user)) { orig.username = user.username; overrodeHandle.add(user); }
                if (setUserProp(user, "username", p.handle)) changed = true;
            } else if (overrodeHandle.has(user)) {
                overrodeHandle.delete(user);
                if (setUserProp(user, "username", orig.username)) changed = true;
            }

            // Optional Display Name (leave Discord's own display name untouched if empty)
            if (enabled !== null && p && p.displayName) {
                if (!overrodeGlobal.has(user)) { orig.globalName = user.globalName; overrodeGlobal.add(user); }
                if (setUserProp(user, "globalName", p.displayName)) changed = true;
            } else if (overrodeGlobal.has(user)) {
                overrodeGlobal.delete(user);
                if (setUserProp(user, "globalName", orig.globalName)) changed = true;
            }

            // Avatar Decoration
            const d = enabled && p && p.decoration && p.decoration.asset ? p.decoration : null;
            const wantDeco = d ? { asset: String(d.asset), skuId: String(d.skuId || "0"), expiresAt: null } : orig.avatarDecorationData;
            const curDeco = user.avatarDecorationData || null;
            const sameDeco = (!curDeco && !wantDeco) || (curDeco && wantDeco && curDeco.asset === wantDeco.asset && String(curDeco.skuId || curDeco.sku_id || "") === String(wantDeco.skuId || ""));
            if (!sameDeco && setUserProp(user, "avatarDecorationData", wantDeco)) changed = true;

            return changed;
        };

        const origProfileBadges = new WeakMap();
        let profStorePatched = false;
        const syncProfileObjectBadges = (profObj, uid, profiles, restoreOnly = false) => {
            if (!profObj || typeof profObj !== "object" || !uid) return false;
            if (!origProfileBadges.has(profObj)) {
                origProfileBadges.set(profObj, Array.isArray(profObj.badges) ? profObj.badges.slice() : []);
            }
            const orig = origProfileBadges.get(profObj);
            const p = restoreOnly ? null : profiles[String(uid)];
            const want = (!restoreOnly && p && Array.isArray(p.badges)) ? normBadges(p.badges) : [];
            const sig = want.join(",");
            if (profObj.__bcpBadgeSig === sig) return false;
            profObj.__bcpBadgeSig = sig;
            let next = orig.slice();
            if (want.length) {
                const custom = want.map(id => {
                    const info = BADGE_MAP.get(id);
                    return info ? {
                        id: "bcp_" + id,
                        description: info.name,
                        icon: "5e74e9b61934fc1f67c65515d1f7e60d",
                        link: "https://discord.com/#bcp-" + id
                    } : null;
                }).filter(Boolean);
                next = [...orig, ...custom];
            }
            return setUserProp(profObj, "badges", next);
        };

        const applyAllDecorations = (restoreOnly = false) => {
            let US = null;
            let UPS = null;
            try {
                US = api.stores.get("UserStore") || api.webpack.findByProps(["getCurrentUser", "getUser"], "getCurrentUser");
                UPS = api.stores.get("UserProfileStore") || api.webpack.findByProps(["getUserProfile"], "getUserProfile");
            } catch { }
            if (UPS && !profStorePatched && !restoreOnly) {
                profStorePatched = true;
                for (const fnName of ["getUserProfile", "getGuildMemberProfile"]) {
                    if (typeof UPS[fnName] === "function") {
                        api.patch(UPS, fnName, orig => function (...a) {
                            const res = orig.apply(this, a);
                            const uid = (res && res.userId) || (typeof a[0] === "string" ? a[0] : (typeof a[1] === "string" ? a[1] : null));
                            if (res && uid) syncProfileObjectBadges(res, uid, getAllProfiles(), false);
                            return res;
                        });
                    }
                }
            }
            if (!US) return;
            if (!decoUserPatched && !restoreOnly) {
                decoUserPatched = true;
                for (const fnName of ["getUser", "getCurrentUser", "findByTag"]) {
                    if (typeof US[fnName] === "function") {
                        api.patch(US, fnName, orig => function (...a) {
                            const res = orig.apply(this, a);
                            if (res && res.id) {
                                const enabled = api.settings.get("unlockDecorations", true) !== false;
                                syncUserDeco(res, getAllProfiles(), enabled);
                            }
                            return res;
                        });
                    }
                }
            }
            const enabled = restoreOnly ? null : (api.settings.get("unlockDecorations", true) !== false);
            const profiles = restoreOnly ? {} : getAllProfiles();
            let changed = false;
            let profChanged = false;
            try {
                const users = US.getUsers && US.getUsers();
                if (users && typeof users === "object") {
                    for (const u of Object.values(users)) {
                        if (syncUserDeco(u, profiles, enabled)) changed = true;
                        if (UPS && UPS.getUserProfile && u && u.id) {
                            try { if (syncProfileObjectBadges(UPS.getUserProfile(u.id), u.id, profiles, restoreOnly)) profChanged = true; } catch { }
                        }
                    }
                }
                const cur = US.getCurrentUser && US.getCurrentUser();
                if (cur && syncUserDeco(cur, profiles, enabled)) changed = true;
            } catch { }
            for (const u of touchedUsers) {
                if (syncUserDeco(u, profiles, enabled)) changed = true;
            }
            if (changed && typeof US.emitChange === "function") {
                try { US.emitChange(); } catch { }
            }
            if ((changed || profChanged) && UPS && typeof UPS.emitChange === "function") {
                try { UPS.emitChange(); } catch { }
            }
        };

        // ---------- shared live profile editor ----------
        bcpCreateEditor = () => {
            const loc = readLocalSelf();
            let draftBadges = normBadges(loc.badges);
            let draftHandle = loc.handle || "";
            let draftDisplay = loc.displayName || "";
            let draftDeco = loc.decoration || null;
            const me = myId();
            const liveMe = me && getAllProfiles()[me];
            if (liveMe) {
                draftHandle = liveMe.handle || draftHandle;
                draftDisplay = liveMe.displayName !== undefined ? liveMe.displayName : draftDisplay;
                if (Array.isArray(liveMe.badges) && liveMe.badges.length) draftBadges = normBadges(liveMe.badges);
                if (liveMe.decoration && liveMe.decoration.asset) draftDeco = liveMe.decoration;
            }

            let curAvatarUrl = "";
            let curDiscordUser = "";
            let curDiscordDisplay = "";
            try {
                const US = api.stores.get("UserStore");
                const u = US && US.getCurrentUser && US.getCurrentUser();
                if (u) {
                    const o = origUserMap.get(u);
                    curDiscordUser = (overrodeHandle.has(u) && o ? o.username : u.username) || "";
                    curDiscordDisplay = (overrodeGlobal.has(u) && o ? o.globalName : u.globalName) || "";
                    curAvatarUrl = (u.getAvatarURL && u.getAvatarURL(null, 80, false))
                        || (u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=80` : "");
                }
            } catch { }
            if (!curAvatarUrl) curAvatarUrl = "https://cdn.discordapp.com/embed/avatars/0.png";

            const card = h("div", { class: "bcp-ed-card" });
            const status = h("div", { class: "bcp-ed-status" }, "Claim a 1–24 char unique @username (e.g. x). Display Name stays Discord's unless set.");
            const setStatus = (msg, cls) => {
                status.textContent = msg;
                status.className = "bcp-ed-status" + (cls ? " " + cls : "");
            };

            const pvAvWrap = h("div", { class: "bcp-ed-pv-av-wrap" },
                h("img", { class: "bcp-ed-pv-av", src: curAvatarUrl, alt: "" })
            );
            const pvDecoImg = h("img", { class: "bcp-ed-pv-deco", alt: "", style: "display:none" });
            pvAvWrap.append(pvDecoImg);

            const pvDisplay = h("span", { class: "bcp-ed-pv-at" });
            const pvAt = h("span", { class: "bcp-ed-pv-count" });
            const pvCount = h("span", { class: "bcp-ed-pv-count" });
            const pvBadges = h("div", { class: "bcp-ed-pv-badges" });
            const previewBar = h("div", { class: "bcp-ed-preview" },
                h("div", { class: "bcp-ed-pv-user" }, pvAvWrap,
                    h("div", { style: "display:flex;flex-direction:column;gap:2px;min-width:0" },
                        h("div", { style: "display:flex;align-items:center;gap:6px" }, pvDisplay, pvCount),
                        pvAt
                    )
                ),
                pvBadges
            );
            const hoverNote = h("div", { class: "bcp-ed-hover" }, "Hover any badge or decoration to preview; click Save & Apply to sync.");

            const updatePreview = () => {
                const cleanU = draftHandle.trim().replace(/^@+/, "");
                const cleanD = draftDisplay.trim();
                const effectiveD = cleanD || curDiscordDisplay || cleanU || curDiscordUser || "User";
                pvDisplay.textContent = effectiveD;
                pvDisplay.className = "bcp-ed-pv-at";
                pvAt.textContent = "@" + (cleanU || curDiscordUser || "username");
                pvCount.textContent = draftBadges.length + " badges" + (draftDeco ? " · Frame" : "");
                if (draftDeco && draftDeco.asset) {
                    pvDecoImg.src = decoUrl(draftDeco.asset, true);
                    pvDecoImg.style.display = "block";
                    pvDecoImg.title = draftDeco.name || "Avatar Decoration";
                } else {
                    pvDecoImg.style.display = "none";
                    pvDecoImg.removeAttribute("src");
                }
                if (!draftBadges.length) {
                    pvBadges.replaceChildren(h("span", { class: "bcp-ed-pv-none" }, "No badges equipped"));
                    return;
                }
                pvBadges.replaceChildren(...draftBadges.map(id => {
                    const info = BADGE_MAP.get(id);
                    if (!info) return null;
                    const img = document.createElement("img");
                    img.src = info.src;
                    img.alt = info.name;
                    img.title = info.name + " (click to remove)";
                    img.draggable = false;
                    img.addEventListener("click", () => {
                        const i = draftBadges.indexOf(id);
                        if (i >= 0) draftBadges.splice(i, 1);
                        renderSections();
                    });
                    return img;
                }).filter(Boolean));
            };

            const handleIn = h("input", { class: "bcp-ed-in", type: "text", maxlength: "24", placeholder: "Username @handle (e.g. x, 1–24 chars)", value: draftHandle });
            handleIn.addEventListener("keydown", e => e.stopPropagation());

            const displayIn = h("input", { class: "bcp-ed-in", type: "text", maxlength: "32", placeholder: "Display Name (local, blank = Discord)", value: draftDisplay });
            displayIn.addEventListener("keydown", e => e.stopPropagation());
            displayIn.addEventListener("input", () => {
                draftDisplay = displayIn.value;
                updatePreview();
            });

            let checkSeq = 0;
            let checkTimer = 0;
            handleIn.addEventListener("input", () => {
                draftHandle = handleIn.value.trim().replace(/^@+/, "");
                updatePreview();
                clearTimeout(checkTimer);
                if (!draftHandle) { setStatus("Username cleared (will show your Discord name).", ""); return; }
                if (!HANDLE_RE.test(draftHandle) || draftHandle.includes("..")) {
                    setStatus("Use 1–24 chars: letters, numbers, _ or .", "bad");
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

            // ---- Tab 1: Profile & Badges ----
            const sectionsHost = h("div");
            const renderSections = () => {
                updatePreview();
                sectionsHost.replaceChildren(...BADGE_GROUPS.map(groupName => {
                    const items = BADGES.filter(b => b.group === groupName);
                    const equippedInGroup = items.filter(b => draftBadges.includes(b.id)).length;
                    const grid = h("div", { class: "bcp-ed-grid" }, ...items.map(b => {
                        const active = draftBadges.includes(b.id);
                        const btn = h("button", { type: "button", class: "bcp-ed-b" + (active ? " on" : ""), title: b.name, "aria-label": b.name });
                        const img = document.createElement("img");
                        img.src = b.src;
                        img.alt = b.name;
                        img.draggable = false;
                        btn.append(img);
                        btn.addEventListener("mouseenter", () => {
                            hoverNote.textContent = b.name + (active ? " · Equipped" : " · Click to equip");
                        });
                        btn.addEventListener("mouseleave", () => {
                            hoverNote.textContent = "Hover any badge or decoration to preview; click Save & Apply to sync.";
                        });
                        btn.addEventListener("click", () => {
                            const idx = draftBadges.indexOf(b.id);
                            if (idx >= 0) draftBadges.splice(idx, 1);
                            else draftBadges.push(b.id);
                            renderSections();
                        });
                        return btn;
                    }));
                    return h("div", { class: "bcp-ed-sec" },
                        h("div", { class: "bcp-ed-sec-h" },
                            h("span", null, groupName),
                            h("span", null, equippedInGroup + "/" + items.length)
                        ),
                        grid
                    );
                }));
            };
            renderSections();

            // ---- Tab 2: Discord Avatar Decorations (Free Unlock + Live Extraction) ----
            let decoList = loadCachedDecos().items.slice();
            let decoQuery = "";
            let decoCat = "All";

            const decoSearch = h("input", { class: "bcp-ed-in", type: "text", placeholder: "Search Discord decorations...", value: "" });
            decoSearch.addEventListener("keydown", e => e.stopPropagation());
            const decoRefreshBtn = h("button", { type: "button", class: "bcp-ed-btn ghost" }, "Extract from Discord");
            const decoRemoveBtn = h("button", { type: "button", class: "bcp-ed-btn ghost" }, "Remove");
            const decoCatsRow = h("div", { class: "bcp-deco-cats" });
            const decoGrid = h("div", { class: "bcp-deco-grid" });

            const renderDecos = () => {
                updatePreview();
                const cats = ["All", ...new Set(decoList.map(d => d.category).filter(Boolean))];
                if (!cats.includes(decoCat)) decoCat = "All";
                decoCatsRow.replaceChildren(...cats.map(c => {
                    const b = h("button", { type: "button", class: "bcp-deco-cat" + (decoCat === c ? " on" : "") }, c);
                    b.addEventListener("click", () => { decoCat = c; renderDecos(); });
                    return b;
                }));

                const q = decoQuery.trim().toLowerCase();
                const filtered = decoList.filter(d => {
                    if (decoCat !== "All" && d.category !== decoCat) return false;
                    if (q && !String(d.name || "").toLowerCase().includes(q) && !String(d.category || "").toLowerCase().includes(q)) return false;
                    return true;
                });

                if (!filtered.length) {
                    decoGrid.replaceChildren(h("div", { class: "bcp-deco-empty", style: "grid-column:1/-1" },
                        decoList.length
                            ? "No decorations match your search."
                            : 'Click "Extract from Discord" above to load all official Discord avatar decorations for free.'
                    ));
                    return;
                }

                decoGrid.replaceChildren(...filtered.slice(0, 240).map(d => {
                    const active = !!(draftDeco && draftDeco.asset === d.asset);
                    const btn = h("button", { type: "button", class: "bcp-deco-tile" + (active ? " on" : ""), title: `${d.name} (${d.category})` });
                    const av = document.createElement("img");
                    av.className = "bcp-deco-tile-av";
                    av.src = curAvatarUrl;
                    av.alt = "";
                    const fg = document.createElement("img");
                    fg.className = "bcp-deco-tile-fg";
                    fg.loading = "lazy";
                    fg.src = decoUrl(d.asset, active);
                    fg.alt = d.name;
                    btn.append(av, fg);
                    btn.addEventListener("mouseenter", () => {
                        fg.src = decoUrl(d.asset, true);
                        hoverNote.textContent = `${d.name} (${d.category}) · ${active ? "Equipped" : "Free · Click to equip"}`;
                    });
                    btn.addEventListener("mouseleave", () => {
                        if (!(draftDeco && draftDeco.asset === d.asset)) fg.src = decoUrl(d.asset, false);
                        hoverNote.textContent = "Hover any badge or decoration to preview; click Save & Apply to sync.";
                    });
                    btn.addEventListener("click", () => {
                        draftDeco = active ? null : { asset: d.asset, skuId: d.skuId || "0", name: d.name || "" };
                        renderDecos();
                    });
                    return btn;
                }));
            };

            decoSearch.addEventListener("input", () => { decoQuery = decoSearch.value; renderDecos(); });
            decoRemoveBtn.addEventListener("click", () => { draftDeco = null; renderDecos(); });
            decoRefreshBtn.addEventListener("click", async () => {
                decoRefreshBtn.disabled = true;
                decoRefreshBtn.textContent = "Extracting...";
                setStatus("Extracting decorations from Discord store & shop API...", "");
                const list = await extractDiscordDecorations(true);
                decoList = list;
                decoRefreshBtn.disabled = false;
                decoRefreshBtn.textContent = "Extract from Discord";
                setStatus(list.length ? `Unlocked ${list.length} Discord decorations (free)!` : "Open Discord Shop once, then click Extract again.", list.length ? "ok" : "bad");
                renderDecos();
            });

            const decoPane = h("div", { style: "display:none" },
                h("div", { class: "bcp-deco-bar" }, decoSearch, decoRefreshBtn, decoRemoveBtn),
                decoCatsRow,
                decoGrid
            );
            const badgePane = h("div", null, sectionsHost);

            let activeTab = "badges";
            const tabBadges = h("button", { type: "button", class: "bcp-ed-tab on" }, `Badges (${BADGES.length})`);
            const tabDecos = h("button", { type: "button", class: "bcp-ed-tab" }, `Decorations (${decoList.length || "Free"})`);
            const switchTab = tab => {
                activeTab = tab;
                tabBadges.className = "bcp-ed-tab" + (tab === "badges" ? " on" : "");
                tabDecos.className = "bcp-ed-tab" + (tab === "decos" ? " on" : "");
                badgePane.style.display = tab === "badges" ? "" : "none";
                decoPane.style.display = tab === "decos" ? "" : "none";
                if (tab === "decos") {
                    renderDecos();
                    if (!decoList.length) {
                        extractDiscordDecorations(true).then(list => {
                            decoList = list;
                            tabDecos.textContent = `Decorations (${list.length || "Free"})`;
                            if (activeTab === "decos") renderDecos();
                        });
                    }
                }
            };
            tabBadges.addEventListener("click", () => switchTab("badges"));
            tabDecos.addEventListener("click", () => switchTab("decos"));

            // Auto-populate decorations silently in background if not cached yet
            extractDiscordDecorations(false).then(list => {
                if (list.length !== decoList.length) {
                    decoList = list;
                    tabDecos.textContent = `Decorations (${list.length || "Free"})`;
                    if (activeTab === "decos") renderDecos();
                }
            });

            const saveBtn = h("button", { type: "button", class: "bcp-ed-btn" }, "Save & Apply");
            saveBtn.addEventListener("click", async () => {
                const clean = handleIn.value.trim().replace(/^@+/, "");
                const cleanDisplay = displayIn.value.trim().slice(0, 32);
                if (clean && (!HANDLE_RE.test(clean) || clean.includes(".."))) {
                    setStatus("Invalid username format (1–24 chars).", "bad");
                    return;
                }
                saveBtn.disabled = true;
                saveBtn.textContent = "Saving...";
                const cleanBadges = normBadges(draftBadges);
                writeLocalSelf({ handle: clean, displayName: cleanDisplay, badges: cleanBadges, decoration: draftDeco });
                const res = await saveRemoteProfile(clean, cleanBadges, draftDeco);
                saveBtn.disabled = false;
                saveBtn.textContent = "Save & Apply";

                if (res.ok) {
                    setStatus("Saved! Username, badges & frame synced for Skycord (Display Name local).", "ok");
                    applyAllDecorations();
                    scan();
                } else if (res.status === 404) {
                    const uid = myId();
                    if (uid) {
                        window.__beecordRanks = Object.assign({}, window.__beecordRanks);
                        window.__beecordRanks.customProfiles = Object.assign({}, window.__beecordRanks.customProfiles, {
                            [uid]: {
                                handle: clean,
                                ...(cleanDisplay ? { displayName: cleanDisplay } : {}),
                                badges: cleanBadges.slice(),
                                ...(draftDeco ? { decoration: draftDeco } : {})
                            }
                        });
                        window.dispatchEvent(new CustomEvent("beecord-ranks"));
                    }
                    setStatus("Applied locally. Redeploy server/ranks-worker.js in Cloudflare so all Skycord users see it!", "");
                    applyAllDecorations();
                    scan();
                } else {
                    applyAllDecorations();
                    scan();
                    setStatus(res.error || "Could not save profile.", "bad");
                }
            });

            const clearBtn = h("button", { type: "button", class: "bcp-ed-btn ghost" }, "Clear Badges");
            clearBtn.addEventListener("click", () => { draftBadges = []; renderSections(); });

            const allBtn = h("button", { type: "button", class: "bcp-ed-btn ghost" }, "Select All");
            allBtn.addEventListener("click", () => { draftBadges = BADGES.map(b => b.id); renderSections(); });

            card.append(
                h("div", { class: "bcp-ed-head" },
                    h("div", { class: "bcp-ed-title" }, "Skycord Profile", h("span", { class: "bcp-ed-tag" }, "Client-Sided")),
                    h("div", { style: "display:flex;gap:6px" }, allBtn, clearBtn)
                ),
                previewBar,
                h("div", { class: "bcp-ed-in-row" }, handleIn, displayIn, saveBtn),
                status,
                h("div", { class: "bcp-ed-tabs" }, tabBadges, tabDecos),
                badgePane,
                decoPane,
                hoverNote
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
        const effectiveDisplay = (uid, p) => {
            if (!p) return null;
            if (p.displayName) return p.displayName;
            if (p.handle && !origGlobalOf(uid)) return p.handle;
            return null;
        };

        const scan = () => {
            if (document.hidden) return;
            const profiles = getAllProfiles();
            const replaceChat = api.settings.get("replaceChatNames", true) !== false;
            applyAllDecorations();

            const profs = [...document.querySelectorAll(PROF_SEL)];
            const innerProfs = profs.filter(p => !profs.some(o => o !== p && p.contains(o)));
            for (const prof of innerProfs) {
                const uid = profileOwnerId(prof);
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
                const wantProfDisplay = effectiveDisplay(uid, p);
                for (const n of prof.querySelectorAll('[class*="nickname_"], [class*="displayName_"]')) {
                    if (wantProfDisplay) setSafeText(n, wantProfDisplay);
                    else restoreSafeText(n);
                }
            }

            // Fallback: also catch any visible standalone profile badge rows inside dialogs/popouts not matched by PROF_SEL
            for (const row of document.querySelectorAll(ROW_SEL)) {
                if (innerProfs.some(pr => pr.contains(row))) continue;
                const uid = ownerId(row) || (() => {
                    const box = row.closest('[role="dialog"], [class*="outer_"], [class*="layer_"]');
                    return box ? profileOwnerId(box) : null;
                })();
                const p = uid && profiles[uid];
                const wantBadges = normBadges((p && Array.isArray(p.badges)) ? p.badges : []);
                if (swapNativeBadgeIcons(row, wantBadges) > 0) {
                    for (const old of row.querySelectorAll("[data-bcp-badge]")) old.remove();
                    continue;
                }
                const sig = wantBadges.join(",");
                if (row.getAttribute("data-bcp-sig") === sig) continue;
                row.setAttribute("data-bcp-sig", sig);
                for (const old of row.querySelectorAll("[data-bcp-badge]")) old.remove();
                for (const id of wantBadges) {
                    const node = buildBadgeEl(row, id);
                    if (node) row.append(node);
                }
            }

            for (const el of document.querySelectorAll('[id^="chat-messages-"] [class*="username_"]')) {
                const aid = replaceChat ? msgAuthorId(el) : null;
                const p = aid && profiles[aid];
                const want = effectiveDisplay(aid, p);
                if (want) setSafeText(el, want);
                else restoreSafeText(el);
            }
            for (const row of document.querySelectorAll('[class*="privateChannels_"] [class*="channel_"]')) {
                const nameEl = row.querySelector('[class*="name_"] [class*="overflow_"], [class*="name_"]');
                if (!nameEl) continue;
                const uid = replaceChat ? ownerId(row) : null;
                const p = uid && profiles[uid];
                const want = effectiveDisplay(uid, p);
                if (want) setSafeText(nameEl, want);
                else restoreSafeText(nameEl);
            }

            ensureProfileSettingsEditor();
        };

        refreshCustomProfile = scan;
        api.dom.observe(scan, { throttle: 140 });
        api.on(window, "beecord-ranks", () => { applyAllDecorations(); scan(); });
        applyAllDecorations();
        scan();

        const loc = readLocalSelf();
        const me = myId();
        if (me && (loc.handle || loc.badges.length || loc.decoration)) {
            const remote = window.__beecordRanks?.customProfiles?.[me];
            if (!remote) saveRemoteProfile(loc.handle, loc.badges, loc.decoration);
        }

        api.cleanup(() => {
            refreshCustomProfile = null;
            bcpCreateEditor = null;
            applyAllDecorations(true);
            for (const el of document.querySelectorAll("[data-bcp-orig]")) restoreSafeText(el);
            for (const b of document.querySelectorAll("[data-bcp-badge], .bcp-badges-row, .bcp-ed-card")) b.remove();
        });
    },

    options(api) {
        const { row, toggle, note } = api.ui;
        const editor = bcpCreateEditor
            ? bcpCreateEditor()
            : note("Enable the Custom Profile plugin to edit your username, Discord badges, and decorations.");
        return [
            note("Customize your unique client-sided Skycord username (1–24 chars), Discord badges, and unlocked Discord avatar decorations (also in Discord Settings → Profiles)."),
            editor,
            row("Unlock & show Skycord Discord decorations (Free)",
                toggle(api.settings.get("unlockDecorations", true) !== false, v => {
                    api.settings.set("unlockDecorations", v);
                    if (refreshCustomProfile) refreshCustomProfile();
                })),
            row("Show claimed username in chat & DM list too",
                toggle(api.settings.get("replaceChatNames", true) !== false, v => {
                    api.settings.set("replaceChatNames", v);
                    if (refreshCustomProfile) refreshCustomProfile();
                }))
        ];
    }
});
