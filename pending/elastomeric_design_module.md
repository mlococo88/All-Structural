# Pending: Elastomeric / Bearing Assembly Design

Open items, decisions for the engineer and notes from other chats for `elastomeric_design_module.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

Asked 2026-12-22. Engineer, 2026-12-22: "add the questions to the pending log for each and we will address later". The tool runs as described until answered.

1. **[CALC] An input for the segment's permanent load, so that the tool also computes the longitudinal seismic force at a fixed line?** AASHTO LRFD 10th Ed. 3.10.9.2: longitudinally, the fixed bearings carry the whole segment. The tool computes the transverse force only; the longitudinal one is entered by hand. Recommended: yes, as an optional input. Bridge Substructure Loading already computes it (Z1F).

## To check in past work (engineer)

- 2026-12-22: Anchor bolts at a fixed bearing sized **longitudinally** with this tool's seismic connection force may be low: the note said until 2026-12-22 that the force applies in either horizontal direction, but it is the transverse force. In the example, 11.76 kip per bearing against 23.52 kip longitudinally (fix log EDEQ).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/smoke/edm-published.mjs` (FHWA-NHI-15-058 examples (A) and (B), fix log EDPUB). Reopen when a source is added; not compared (no local copy): CDOT BDM Example 2. The comparisons are recorded in the fix log and in each test's header.
- 2026-12-23, from the abutment calculator chat: a results pop-out window (`shared/popout.js`) still shows the page header, the tab bar and, where the tool has one, the summary column around the tab (display only). On the abutment the engineer asked to see only the tab (fix log OPOP2 of `abutment_calculator`). Question for the engineer: the same here? Suggested: add those parts to the `hide` list of `SharedPopout.init`, with a way back for links to other tabs.
