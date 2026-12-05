# Redesign v1 check changes

- Shop purchase authority, purchase dialog, and Patron Pack checks moved from `shop.html` to `market.html`, the Coin Exchange's new home.
- Android download, checksum, and JavaScript URL checks moved from v12 to the current v20 release. The public page validator uses the same canonical v20 paths.
- Required page coverage now includes the thirteen redesign pages and the eight compatibility redirects. Codex surface and account, market, support, community and release checks remain in place.
- The offline redesign check now validates in-repository fragment targets as well as file paths; an explicit allow-list is reserved for runtime-generated IDs. It currently has no entries.
- The offline redesign check compares the Android release fallback facts in `js/app.js` and `js/support.js`.
