# Pending: Moving Load Generator

Open items, decisions for the engineer and notes from other chats for `Moving Load Generator.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] Lane-type legal loads: keep the two trucks exactly 30 ft apart in new projects?** Built 2026-12-22 (fix log MLHX) to match your Steel Bridge rule and AASHTO MBE 4th Ed. 6A.4.4.2.1a, Fig. D6A-5. It lowers the pier moment by up to 10 % (150 + 150 ft: −2701.7 → −2430.2 kip-ft per lane) against trying every spacing of 30 ft and more. Saved projects keep the old rule with a note. Recommended: keep.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/mlg-published.test.mjs` (Caltrans BDM 4.7 Table 4.7.2, HL-93 simple spans 30 and 100 ft, match) and `tests/engine/mlg-published-nhi.test.mjs` (FHWA-NHI-15-047 4.4.3.1, two 100 ft continuous spans, match). Reopen when a source is added; not compared (no usable local source): continuous negative moment / interior reaction with the 90 % two-truck case (3.6.1.3.1), E80 and the deflection envelope. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). The report is also squeezed to about a third of the window at 1200 px. On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
