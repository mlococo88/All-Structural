# Pending: Elastomeric / Bearing Assembly Design

Open items, decisions for the engineer and notes from other chats for `elastomeric_design_module.html`. Rules and format: [README.md](README.md).

## Open

- **Elastomeric:** with the MassDOT 0.03 rad tolerance the default pad needs restraint per 14.7.5.4 (accepted as is); n not increased for cover layers (conservative).
  (2026-12-03: n now gets + ½ per qualifying cover layer, #1797/#1798; the 0.03 rad tolerance follows the owner selector.)

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: AASHTO LRFD 14.7 worked examples (FHWA/NHI bearing design examples, state DOT bearing design guides)). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - 2026-12-08, overnight run: searched for AASHTO LRFD 14.7 elastomeric bearing worked examples. Candidates found (not yet compared): CDOT Bridge Design Manual calculation Example 2, "Type I Bearing (Steel Reinforced) (Method A)" (2021, AASHTO LRFD 7th Ed. basis; codot.gov); FHWA LRFD Steel Girder Superstructure Design Example, Design Step 6 (abutment bearing, Method A; fhwa.dot.gov/bridge/lrfd/us_ds6.cfm); FHWA LRFD Prestressed Concrete Girder Design Example, Design Step 6 (Method B; fhwa.dot.gov/bridge/lrfd/pscus06.cfm, also as an INDOT PDF on in.gov). codot.gov and fhwa.dot.gov could not be reached from the session (network settings), so no values were compared; item stays open. Note for the comparison: the FHWA examples predate the 2009 rewrite of 14.7.5/14.7.6, so differences in the rotation and stability checks are expected from the edition.
