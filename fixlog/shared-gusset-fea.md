# Fix log — shared/gusset-fea.js (window.SharedGussetFea)

Shell finite element analysis of a gusseted truss joint up to failure (GPFEA). Made for `Gusset Plate Rating.html`. Uses the element geometry and the sparse ordering of `shared/plate-fea.js` (unchanged), which must be loaded first.

## 2026-12-24 — PR: claude/charming-planck-jj3itd (GPFEA PR 1) — new shared file: the solver   [NEW CALCULATION; no tool loads it yet; no existing result changes]
- **Why (engineer, 2026-12-24):** "I want to make a fea analysis option for the gusset plate. We already did this for the base plate so you can see that as an example."
- **Where:** new `shared/gusset-fea.js` (classic script, one namespace, no DOM, no storage), new `tests/engine/gusset-fea.test.mjs` and `tests/engine/gusset-fea-joints.test.mjs`, `shared/README.md` row. API and assumptions are in the file header.
### Governing provisions / references (read in the licensed copies; paraphrased)
- **AASHTO MBE 4th Ed. (2026) 6A.6.12.6.11:** a refined simulation may give the nominal resistance of gusset plates in place of 6A.6.12.6.6 to 6A.6.12.6.9, times 0.90. **C6A.6.12.6.11:** shell elements for the plates, beams for the members, large deflections, yielding with hardening, every fastener by itself with its load-slip curve, an initial out-of-plane shape (the least of the longest free edge / 150, 0.1 × the gap between the member and the next fasteners, the plate thickness), sideways movement of the joint allowed, loads in proportion; such models were within about 9 % of tests. **L6B.2.6.8:** the same for load factor rating, without a factor.
- **MBE 4th Ed. Appendix A, Examples A12, A13, A14:** refined analyses of three joints, the published results the tests compare with.
- **AISC Steel Construction Manual, eccentrically loaded bolt groups** (Crawford & Kulak 1971): R = R_ult(1 − e^(−10Δ))^0.55, Δ_max = 0.34 in.
- **NCHRP 12-84** practice: 4 % plastic strain at mid-thickness as a limit. Not in the MBE.
- Element and solution methods (not provisions): MITC4 (Bathe & Dvorkin 1985), QM6 (Taylor, Beresford & Wilson 1976), cylindrical arc length (Crisfield 1981).
### Model (each item is an assumption the tool states)
- **Plates:** one flat shell mesh per face, 4-node elements (2 × 2 points), von Karman deflections from an initial shape; MITC4 shear; 8 internal modes per element, condensed (4 in-plane bending, 4 rotation modes). Plies of one face act together in plane and bend separately. Thickness by zones, taken evenly from both sides.
- **Steel:** von Mises, associated flow, isotropic hardening on a piecewise linear curve, 7 points through each ply.
- **Members:** elastic beams with P-delta from the first fastener to the length L, far end held sideways and against twist. The work point is held across the chord (in the plane of the plates and out of it) and against twist; the other members can sway. A chord that was free in the plane buckled as a beam over two panels while the plates stayed elastic (default joint of the tool with all forces reversed: stopped at 0.88 of the dead load; held: live load factor 0.93). Splice plates of a cut chord: springs with a yield force.
- **Fasteners:** one spring per hole and face between the member and the mean displacement of the plate over a circle; the curve above in the direction of the slip.
- **First shape:** for each listed compression member the elastic shape under a sideways force at its first fastener, scaled to the wanted bow there.
- **Load path:** stages (dead, then live to failure), arc length over all displacements, consistent tangent. The tangent at the end of every step is factorized and its negative pivots counted: a step that lands on an unstable state above the last stable load is cut, so a maximum or a fork cannot be stepped over; the first step over the maximum is made again in shorter ones. Ends: largest load, plastic strain limit, fastener deformation limit, cap.
- **Not modelled:** fastener holes (so net section fracture, block shear and bearing stay with the hand checks), contact and friction, residual stress.
### Worked check case (by hand)
- **Simply supported square plate in compression**, b = 20 in, t = 0.2 in, E = 29,000 ksi, ν = 0.3: σ_cr = 4π²E/(12(1 − ν²)) (t/b)² = 4(9.8696)(29,000)/10.92 × (0.01)² = 10.48 ksi, N = 10.48 × 20 × 0.2 = 41.9 kip. Solver: within 0.2 %.
- **Plate with a hole of 0.4 of its width**, F_y: limit load N = (1 − 0.4) F_y w t = 0.6 F_y w t.
- **Elastic member that buckles beside stiff plates:** 45° diagonal, I = 10 in⁴, L = 198 in from the joint, one end fixed in rotation, one pinned: P_e = 2.046π²EI/L² = 2.046(9.8696)(29,000)(10)/198² = 149.4 kip. Solver with a first bow of 0.1 in: 0.735 × 200 = 147.0 kip.
### Other check cases (all in the test files; no reference value comes from the solver)
- **Elements:** patch tests (exact), Timoshenko Tables 8 and 35 (within 1 %), clamped plate at large deflection, square plate beyond buckling, column strengths of a pin-ended strip (elastic-plastic), limit load N = 0.6 F_y w t of a plate with a hole.
- **Fasteners:** eccentric groups against the instantaneous center method (within 2 %). **Equilibrium** of every accepted step; tangent = derivative of the internal forces.
- **MBE 4th Ed. Appendix A**, force of the compression member at failure (published / here at f = 0.7): A12 3,773 / 3,709 kip, A13 2,390 / 2,255 kip, A14 1,316 / 1,264 kip (strain limit off; with the 4 % limit 1,186 kip, reached at the end of the slot). Member sections and some dimensions are scaled from the figures. The tests use coarser meshes (3,965, 2,342 and 1,308 kip).
- **University of Alberta tests** (Yam & Cheng 1993) GP2, SP2: 1,498 and 1,061 kN; tests 1,356 and 1,010 kN; an independent CalculiX model 1,476 and 1,049 kN.
- **OpenSees 3.8.0** (independent program and element: ASDShellQ4, J2PlateFibre, corotational; same nodes, first bow and fastener curve), 11 models, t = 1/4 to 1/2 in: failure load here 0.7 to 3.9 % below OpenSees, less with smaller elements (0.7 to 1.6 % at 1/2 in elements); five are recorded in the test file.
### Studies behind the settings (run once, not in the tests)
- **Mesh** (default joint of the tool, f = 1.4 / 1 / 0.7 / 0.5): 682.6, 658.0, 645.1, 639.4 kip; the loads fall with the square of the element size, to about 633. A12: 3,826 / 3,702 at f = 1 / 0.7. Thin plates (1/4 in): up to 20 % too high at f = 1. Hence f = 0.7 as default (element size √area / 31 away from the member ends).
- **Load steps:** 88 random joints (Warren, Pratt, one to four web members, continuous and spliced chords, t = 1/4 to 1 1/4 in, F_y 33 to 100 ksi) with the default steps and with steps five times as small and a tenth of the tolerance: failure factors within 1.5 % in all, within 0.5 % in 83.
- **Stability test:** without it a slender web member (I = 10 in⁴ in the check case above) went on to 254 kip, 1.7 times its Euler load, because the step landed on the unstable branch.
- **Side of the first bow:** one plate with 25 % loss: 598 or 557 kip depending on the side. The caller analyses the patterns that can govern.
### Limits of use
- One joint, flat plates, members concentric with the work point; at least one chord member. Elements follow a zone of reduced thickness down to 1/8 in.
