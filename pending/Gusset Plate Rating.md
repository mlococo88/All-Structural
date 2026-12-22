# Pending: Gusset Plate Rating

Open items, decisions for the engineer and notes from other chats for `Gusset Plate Rating.html`. Rules and format: [README.md](README.md).

## Open

- **[CALC] Basic corner check, Eq. 6A.6.12.6.7b-17 (GPR-1, 2026-12-13): confirm the reading.** The printed K_lbs = 4.6 − 6.4 ln(a/b) + 4.3 ln(a/b)² − ln(a/b)³ is read with the powers on the logarithm, 4.3[ln(a/b)]² − [ln(a/b)]³ (the natural-log best-fit curve the commentary describes; ln[(a/b)ⁿ] would make it a straight line in ln(a/b)). Please confirm against the printed MBE 4th Ed. It matters only for a long buckling span with a/b ≥ 0.75 (Eq. -16); MBE App. A A12.8.2 and A13.7.2 both have a/b < 0.75 and match. Code: `bccOf`, anchor `Klbs = 4.6 - 6.4 * x`.
- **[CALC] LFR after the move to MBE 4th Ed. Appendix L6B.2.6 (GLFR, 2026-12-13; fix log GLFR). Questions for the engineer; nothing below is changed yet.**
  1. **LFR rivets.** Table L6B.2.6.1-1 refers rivets to the LRFR Table 6A.6.12.5.1-1. MBE 4th Ed. 6B.5.3.1, Table 6B.5.3.1-1 (p. 6-181) gives φF_vu for power-driven rivets: Grade 1 / A141 32 ksi, Grade 2 43 ksi, unknown 27 ksi. It reduces them by 1 − 0.25L/50 up to 50 in and by 25 % above. The tool keeps Std. Spec. Table 10.56A: 30 / 38 ksi, and 25 ksi for unknown rivets (M6), × 0.80 above 50 in. Options: (a) Table 6B.5.3.1-1 with its length factor (recommended: it is the MBE's own LFR rivet table and matches the LRFR φ_sF_uR_1 values); (b) keep as is.
  2. **A307 bolts:** decided by the engineer 2026-12-13: not added (the tool has no A307 grade). Nothing to do.
  3. **Whitmore buckling factor.** Eq. L6B.2.6.4-1 is printed as φ_cg(0.58)A_sF_cr, while Example A11B.5 and A11B.6 compute φ_cg(0.85F_crA_g), the Std. Spec. 10.54.1.1 form, with φ_cg = 1.00. The tool keeps 0.85, which reproduces the example. Confirm 0.85, or a printing error the other way?
  4. **Whitmore net fracture in LFR** (φ_u 0.80 × F_uA_n, from FHWA-IF-09-014): L6B.2.6.5 has no such check, because the effective area A_e = A_n + βA_g of the yield check covers net fracture. Kept as an extra check, which is conservative. Remove it for LFR?
  5. **R_p in LFR shear fracture:** Eq. L6B.2.6.3-2 has no R_p. The tool applies R_p as for LRFR (0.90 for punched holes), which is conservative. Remove it?
  6. **LFR chord splice net section:** L6B.2.6.6 uses the same e for the net and gross sections. The tool takes e_n of the net section and the optional 0.85A_g limit and U, as for LRFR. Keep?

## Notes from other chats

<!-- Add new notes at the end of this list, one bullet each (format in README.md). -->
- 2026-12-08, from the steel-bridge chat (engineer's request, all apps): **Verification against published worked examples** — done against the local MBE 4th Ed. (2026) Appendix A: A11A and A11B (joint L2, LRFR and LFR), A12 (joint L16) and the basic corner checks of A12.8.2 and A13.7.2, all pinned in `tests/engine/gusset-published.test.mjs` (fix log VERIFY, VERIFY2, GLFR, GPR-1). Left: the chord splice net section of A11A (its A_n comes from a drawing); the rest of A13 and A14 (refined corner check, truncated Whitmore, finite element results: not in the tool); FHWA-IF-09-014 / NJDOT examples (not local).
- 2026-12-13, engineer decision (GPR-3, recommended option): **Service II slip check: keep the article reading** — no φ_sφ_c on the slip resistance (MBE 4th Ed. Eq. 6A.4.2.1-4 and C6A.4.2.1: φ = 1.0 at non-strength limit states), so the tool's 16.68 stands against the example's 14.44 (A11A.2, which applies φ_sφ_c). No code change; the difference stays pinned and explained in `tests/engine/gusset-published.test.mjs`. Closed.
