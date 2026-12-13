# Pending: MIDAS continuous beam

Open items, decisions for the engineer and notes from other chats for `apps/midas-continuous-beam/`. Rules and format: [README.md](README.md).

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/midas-cb-published.test.mjs` (AISC Table 3-23 two and three equal spans; Caltrans BDM 4.7 HL-93 simple spans; all match). Reopen when a source is added; not compared: a published continuous-span HL-93 envelope, and a run of the generated model in MIDAS Civil NX (not available). The comparisons are recorded in the fix log and in each test's header.
- 2026-12-13, engineer decision (X-1 follow-up): **Output pop-out windows (OPOP): not applicable to this tool** — it works against the live MIDAS Civil API (the model it builds and the results it reads back belong to the open MIDAS session), so a second window has no saved project to re-read its results from. Closed; no code change.
