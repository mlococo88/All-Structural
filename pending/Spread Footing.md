# Pending: Spread Footing

Open items, decisions for the engineer and notes from other chats for `Spread Footing.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **B15, result changed in the 2026-10-12 sweep, please review** (#142): Depth factors default Off for new projects (default DCR 0.64 → 0.70).

## Open

- 2026-12-24 (SFRV-7): read ACI 318-19 8.6.1.2 in the printed code and compare it with the tool's check: where v_uv > φ2λ_sλ√f′c, A_s,min = 5·v_uv·b_slab·b_o/(φ·α_s·f_y) within b_slab. The text was not available first-hand when the check was written. Engineer decision 2026-12-24: a shortfall stays REVIEW.

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-13, engineer decision (X-4, blocked verification items closed; applied to this log 2026-12-22): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: `tests/engine/spread-footing-published.test.mjs` (FHWA GEC 6 Example 1 and C-1, FHWA HI-98-032 §8.5; matches and explained differences in fix log SFVER). Reopen when a source is added; not compared (none local): the structural ACI 318 footing examples (candidates in the fix log, 2026-12-22).
