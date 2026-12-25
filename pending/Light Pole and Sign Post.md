# Pending: Light Pole and Sign Post

Open items, decisions for the engineer and notes from other chats for `Light Pole and Sign Post.html`. Rules and format: [README.md](README.md).

## Questions for the engineer

From the 2026-12-24 review; nothing below was changed.

1. **[CALC] Fig. 29.3-1, row s/h = 0.7.** The row added on 2026-12-24 (1.90 1.85 1.75 1.70 1.65 1.60 1.60 1.55 1.55 1.55 1.55 1.55) matches the ASCE 7-16 Load Generator but was not compared with the printed figure: no local copy of Ch. 29. Please check it against the book.
2. **[CALC] IBC mode, torsion of opposite arms.** The wind torque of opposite arms still cancels in the IBC mode; the LRFDLTS mode now loads one side only (Fig. 3.9-2). ASCE 7-16 has no such rule. Recommendation: do the same in the IBC mode.
3. **[CALC] IBC §1807.3.2.2, pole restrained at grade.** S₃ is increased with depth to 15 ft; one reading of the section caps the depth at 12 ft. Which applies? It matters only for restrained shafts deeper than 12 ft.
4. **LRFDLTS, 2.5 % of the height (Art. 10.4.2.1).** Information only since 2026-11-02. Should it be a check for sign supports?
5. **Arm self-weight** is not modelled: include it in the fixture weight W. Recommendation: a note beside W, or an input for the arm weight.
6. **[CALC] Flexural-member minimum (LP11), crack-control bar spacing.** ACI 318-19 §9.7.2.2 / §24.3 limits the bar spacing of beams; the tool says it is not checked. Add it, with the service steel stress from a cracked section? The simple stress of 2/3 f_y (§24.3.2.1) can fail widely spaced bars that a calculated stress passes.
7. **[CALC] IBC §1810.3.9 as a minimum-steel basis.** §1810.3.9.2 requires reinforcement in a cast-in-place deep foundation where there is uplift or M_u exceeds the design cracking moment 3√f'c·S_m (§1810.3.9.1); §1810.3.9.4 adds the seismic minimums. Add this as another basis, with an SDC input? It would also settle the part above grade as a plain concrete pedestal (ACI 318-19 §10.1.2, Ch. 14; not in SDC D to F, §14.1.4).
8. **[CALC] Soil torsion resistance of the shaft (open item N2), IBC mode.** The engineer asked on 2026-12-25 what is needed to add it. Proposed: allowable shaft resistance f_s = min(q_a/6, 500 psf) (IBC §1810.3.3.1.4, read in the 2018 edition; confirm in 2021), T_allow = π·b·d_eff·f_s·b/2 against the ASD torsion; no new input needed except an optional f_s from a geotechnical report. To decide: the depth neglected at the top; whether side friction may be counted while the vertical load is carried by end bearing (the section does not let the two act together without a geotechnical investigation). LRFDLTS mode: Art. 13.6 gives no method, so it stays REVIEW unless the engineer chooses one.
9. **Fixture C_f is on the Pole tab** (`#cfLum`, F = q_z·EPA·C_f). Move it to the Fixtures tab, with the note "1.0 if the catalogue EPA already includes drag"? The id and saved data stay the same.

## Open

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->

- 2026-12-13, engineer decision (X-4, recommended option): **Verification against published worked examples: closed, verified to the extent of the local sources.** Pinned: no published example is local (the local LRFDLTS PDFs are the specification only); the hand-check tests already pinned are `tests/engine/lightpole.test.mjs`, `lightpole-lts.test.mjs`, `lightpole-bmb.test.mjs`, `lightpole-edgeon.test.mjs`, `lightpole-segments.test.mjs`, `lightpole-sources.test.mjs` and the `tests/smoke/lightpole-*.mjs` smokes. Reopen when a source is added; not compared: an LRFDLTS sign / luminaire example and an IBC 1807.3.2.1 embedment example. The comparisons are recorded in the fix log and in each test's header.
