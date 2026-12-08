# Pending: MIDAS MCT generator (index)

Open items, decisions for the engineer and notes from other chats for `index.html`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples.** Search the internet for worked, verified example calculations this tool can be checked against (suggested sources: MIDAS Civil tutorial and verification models (compare the generated MCT model's results with published MIDAS verification examples)). For each example found: enter its inputs, compare every intermediate and final value with the tool's, and record the match or a reasonable explanation of each difference (code edition, assumption, rounding, method). Keep the sources' URLs and the comparison in a test where the example's numbers can be pinned (tests/engine or tests/smoke) and a short summary in the fix log. A difference that points to a wrong result is a **[CALC]** item for the engineer (CLAUDE.md §4): note it here, don't change the calculation without the engineer's decision. Never copy copyrighted text into the repo; cite and paraphrase.
  - Overnight run 2026-12-08: searched for the FHWA Steel Bridge Design Handbook Design Example 2A (two-span continuous composite I-girder; FHWA-HIF-16-002, 2015, LRFD 7th Ed.; AISC/NSBA 2022 update to the 9th Ed.) to check the Steel Calc zone's 6.10.8 Fnc / Mnc and 6.10.9 Vn at the pier. Both copies (rosap.ntl.bts.gov, www.aisc.org) are outside this session's allowed network hosts, so nothing was compared. No MIDAS Civil verification model was looked for: the tool writes the MCT text and reads MIDAS results back, so a MIDAS comparison needs MIDAS itself. Next step: allow those hosts (or attach the PDF), then enter the pier section plates into a Steel Calc zone (note: the example's Dc at the pier includes the deck rebar; the zone uses the bare steel section) and compare λf, λpf, Rb, Lp, Lr, Fnc, Mnc and Vn. Still open.
