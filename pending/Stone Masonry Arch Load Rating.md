# Pending: Stone Masonry Arch Load Rating

Open items, decisions for the engineer and notes from other chats for `Stone Masonry Arch Load Rating.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B16, result changed in the 2026-10-12 sweep, please review** (#163): Trucks now side by side on barrels ≥ 20 ft (Auto lanes, Art. 3.6.3): default HS20 RF 0.77 → 0.63, old projects too. "1 lane" restores the old numbers.
- Confirm side-by-side trucks and the Auto lane rule for arches (MassDOT §7.2.7)
- AREMA impact 0.60 basis
- Type 3-3 for posting
- re-run the K-01-001 file.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/arch-published-examples.mjs` (closed-form two-hinged, fixed and funicular arch cases, fix log ARVER) and `tests/smoke/arch-node-worked.mjs`. Reopen when a source is added; not compared: no published masonry-arch rating example uses the MassDOT §7.2.7 elastic method. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-12, from the MIDAS Beam add-in chat: **Harsco TS-30 weight.** The vehicle `TS30` has axles 46.65 k + 56.35 k = 103.0 k, but `gvw: 103.4` and `tons: 51.7` (and the name "(103.4 k)"); a rating in tons uses 51.7 t, 0.4 % above 51.5 t if the axles are right. Same record and question in `pending/index.md` (MCT File Generator): which is the source value? Then make the axles, gvw and tons agree.
