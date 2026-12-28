# Pending: Timber Beam Check

Open items, decisions for the engineer and notes from other chats for `Timber Beam Check.html`. Rules and format: [README.md](README.md).

## Engineer checks and decisions (moved from ENGINEER_CHECKS.md, 2026-12-28)

The tool runs as described until answered; "rec" is the recommendation it follows. Some may have been settled since by a later fix: check the fix log first.

- **A6, check:** NDS 2018 equation numbers in the calc sheets (3.3-2, 3.3-5, 3.3-6, 3.4-2, 3.4-3, 3.5-1, 3.10-2) and the 3.3.3 / 3.3.3.7 wording the top-edge R_B fix relies on. All built-in values with a "verify" badge (Reference values tab). (`fixlog/Timber Beam Check.md` R1-f, R5)
- **A7, check:** Supply values not built in, if wanted: Southern Pine Stud (Table 4B), SPF timbers (Table 4D), Dense / Non-Dense grades, other glulam combinations. (P2-3)
- **B6, result changed in the 2026-10-12 sweep, please review** (#150): Point loads within d of a support now count in design shear (were ignored). x/d option off by default.
- Deflection transient set (rec keep)
- x/d option default off
- ASCE 7 edition.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: no published example is local (no NDS example on disk); the hand-check tests already pinned are `tests/engine/timber-aashto.test.mjs`, `timber-aashto-checks.test.mjs`, `timber-aashto-env.test.mjs`, `timber-aashto-loads.test.mjs` and the `tests/smoke/timber-*.mjs` smokes. Reopen when a source is added; not compared: an AWC / NDS 2018 sawn or glulam example (e.g. Dlubal 001587). The comparisons are recorded in the fix log and in each test's header.
