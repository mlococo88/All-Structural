# Pending: Section Property Calculator

Open items, decisions for the engineer and notes from other chats for `Section Property Calculator.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **A3, check:** AutoCAD MASSPROP: export a 1 × 1 square with its corner at 0,0 (tool-origin basis) — Product of inertia should read XY = +0.25; note which order MASSPROP lists the principal moments in. (`fixlog/Section Property Calculator.md` X-O1)

## Open

None. The improvements proposed in the review of 2026-12-29 are all built (SPFEA, SPTAB, SPMP, SPN3, SPAW, SPXL).

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/spc-aisc-verify.test.mjs` (AISC Shapes Database v16.0 tabulated properties) and `tests/engine/spc-published.test.mjs` (AISC Design Examples V16.0 E.12 and F.14). Reopen when a source is added; not compared (none local): a textbook composite / transformed-section example. The comparisons are recorded in the fix log and in each test's header.
