# Fix log: shared/py-engine.js (window.SharedPy)

## 2026-12-31 — PR: claude/upbeat-keller-whft5i — PDFA: new shared file, moved from Pile Designer   [pure move: no formula, constant or tolerance changed]
### Where
Lines 2423-2443, 2565-2863, 3586-3873, 3930-3955, 4032-4054 of the old page (`git show dad69cbc:"Pile Designer.html"`), byte for byte, inside a function that returns
`window.SharedPy = { pyEffDepth, REESE_AS, REESE_BS, REESE_AC, REESE_BC, reeseInterp, reesePuTheory, reeseP, PY, pyPofY, pySecantEs, pyPuIntegral, pyGeorgiadis, pyRowEnds, pyDense, mphiSection, solvePyPile, PY_RETRY_CLOSURE_PCT, pyRetryCheck, solvePyWithRetry }`. Added: a local copy of the app's number format `fmt`, used only in the solver's messages.
### Basis (unchanged)
Matlock (1970) soft clay; Welch and Reese (1972) stiff clay; Reese, Cox and Koop (1974) sand; API RP 2A sand; Reese (1997) weak rock; Georgiadis (1983) layering.
### Check
60 random piles (1 to 4 layers, cracked and uncracked EI, scour, cyclic) before and after: 0 different, bit for bit. `pile-solver-exact.test.mjs`: the banded elimination against the plain one.
### Tools that load it
`apps/pile-designer/index.html`.
