# Fix log — shared/section-fea.js (window.SharedSectionFea)

Loaded by: see `shared/README.md`. Tests: `node tests/engine/run.mjs section-fea`.

## 2026-12-29 — PR: claude/spc-fea — created: torsion, warping and shear of a cross-section by finite elements (SPFEA)   [CALC]
- **Why and hand checks:** `fixlog/Section Property Calculator.md`, SPFEA. First user: Section Property Calculator.
- **API:** `analyze({ parts: [{ id, n, prims }], holes, joint(a, b), tol, area, nu, scale })` → `{ ok, why, A, J, Cw, sc, xo, yo, Avx, Avy, pieces, joints, corners, mesh, tauT(), tauV('x' | 'y'), … }`. `prims`: polygons and circles with a sign (−1 cuts out). No DOM; runs in Node.
- **Method:** (1) the outlines of all parts are cut at every crossing and touch (`graph`); (2) constrained Delaunay triangulation, refined until no triangle is flatter than about 20° or larger than the local size (`mesh`: thickness across the material × 0.35, at most 1/8 of the part's longer side); (3) a node on a contact is one node per part, joined again where the joint passes shear (`join`); (4) six-node triangles, profile Cholesky after a reverse Cuthill-McKee ordering (`run`): warping ω, and the shear functions Ψ, Φ for ν = 0.30; (5) J = Σ n∫(x² + y²)dA − ωᵀF; the Trefftz shear centre; C_w (`warping`).
- **Limits:** a round part on a flat face touches along a line: not a joint. Stresses at sharp inside corners have no limit (`corners` lists them with a radius to leave out). At most about 40,000 points.
- **Shear centre:** Trefftz (independent of ν). The Python program used for reference puts the shear centre of elasticity theory in the same C_w formula; for a section with a thick slab its C_w is 1.6 % lower. Ours equals ∫n ω_n² dA added up over the mesh (a test).
