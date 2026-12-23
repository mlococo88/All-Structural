# Pending: Stone Masonry Arch Load Rating

Open items, decisions for the engineer and notes from other chats for `Stone Masonry Arch Load Rating.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/arch-published-examples.mjs` (closed-form two-hinged, fixed and funicular arch cases, fix log ARVER) and `tests/smoke/arch-node-worked.mjs`. Reopen when a source is added; not compared: no published masonry-arch rating example uses the MassDOT §7.2.7 elastic method. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-12, from the MIDAS Beam add-in chat: **Harsco TS-30 weight.** The vehicle `TS30` has axles 46.65 k + 56.35 k = 103.0 k, but `gvw: 103.4` and `tons: 51.7` (and the name "(103.4 k)"); a rating in tons uses 51.7 t, 0.4 % above 51.5 t if the axles are right. Same record and question in `pending/index.md` (MCT File Generator): which is the source value? Then make the axles, gvw and tons agree.
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). The tab is also squeezed to about a third of the window at 1200 px. On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
