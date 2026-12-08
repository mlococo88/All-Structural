// The owner's η on deck placement / construction (ETAC, engineer decision 2026-11-01; AASHTO LRFD 10th Ed. 3.4.2.1 at the Strength limit
// state with Eq. 1.3.2.1-2; m not applied): every user of SBDConstr.factors() (Constructibility GS14–GS16 and the overhang brackets OH1–OH5,
// the Shear tab's GS16, the Cross-frames bracing M_u, the Splices tab's deck placement combination) takes γ_DC 1.25η, γ_CL 1.50η; the overhang
// bracket factors are these (one source; the saved P.constr.oh.gam kept and flagged). A GirderDetail lf (no etaC) gives η = 1 on construction.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'ui/demands.js', 'ui/flexure.js', 'ui/shear.js', 'ui/framing.js', 'ui/splices.js', 'ui/constructibility.js'].map(E)));
const J = v => JSON.parse(JSON.stringify(v)), near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
// CLC (2026-11-09): a new project calculates its construction live load; these hand values are for M_CL = 0, so the projects here keep the
// former default (clCalc off, as a project saved before). The η factors on γ_CL are what this test checks.
const proj = (ridot, ext) => { const P = W.SBDModel.defaultProject(); P.analysis.clCalc = false; if (ridot) P.ownerRules = { owner: 'RIDOT', eta: { D: 'no', R: 'auto', I: 'yes' } }; if (ext) P.girders[0].position = 'exterior'; return P; };

test('Deck placement factors × the owner\'s η (not m): Constructibility, overhang brackets, Shear GS16, Cross-frames M_u, Splices (ETAC)', () => {
  const C = W.SBDConstr, L = W.SBDOwners.loadFactors('RIDOT', { I: 'yes' }, 5); assert.equal(L.etaC, 1.05); assert.equal(L.m, 1.2);
  const G = C.factorsOwner(L); near(G.cdc, 1.3125, 1e-12, 'γ_DC'); near(G.ccl, 1.575, 1e-12, 'γ_CL');
  assert.equal(C.factorsOwner({ eta: 1.05, m: 1.2 }).cdc, 1.25);   // a GirderDetail lf (no etaC): as GirderDetail, no η on construction
  assert.equal(W.SBDShear.factorsOwner({ eta: 1.05, etaN: 1, m: 1.2 }).cdc, 1.25); near(W.SBDShear.factorsOwner(L).ccl, 1.575, 1e-12, 'shear γ_CL');
  // GS14 at x = 77.00 ft: M_c = γ_DC M_DCc + γ_CL M_CL = 1.25(548.020) + 1.50(0) = 685.02 → 1.3125(548.020) = 719.28 kip-ft; f_bu 7.3845 → 7.7537 ksi.
  // Nonprismatic L_b 68.20–90.20 ft (22.00 ft = 264 in; conservative γ_e bound, 6.10.8.2.3c), top flange 16 × 0.75, steel section S_top = 1113.19 in³.
  // SBCON (engineer decision 2026-11-10): K, f_s and f_bu,gov all from M_c = 1.25M_DCc + 1.5M_CL (was K from 1.25M_DC1: K 10.253, γ_e 0.7642, F_nc 9.3877,
  // ratios 0.7866 / 0.8259). SBGE (2026-11-10): γ_e passed directly from bracingC, the bound min_j F_e,j/f_max,j (was F_e,s/(K f_s) = 57.856/(1.612 · 7.3845)
  // = 4.8604, K rounded to 3 decimals). Section j 68.20–88.00 ft, top flange 16 × 0.75: r_t,j = 3.7535 in, F_e,j = π²(29,000)/(264/3.7535)² = 57.86 ksi,
  // f_max,j = 11.902 ksi: γ_e = 57.86/11.902 = 4.8609; f_bu,gov = 1.25(911.7)(12)/1113.19 = 12.285 ksi (x = 68.20, η 1); F_e = 4.8609(12.285) = 59.716 ksi;
  // r_t = (264/π)√(59.716/29,000) = 3.8133 in; L_p = 1.1(3.8133)√580 = 101.02 in; SBLTB (engineer decision 2026-12-08, Art. 6.10.8.2.3a):
  // F_yr (LTB) = 0.5F_yc = 25 ksi, L_r = π(3.8133)√(29,000/25) = 407.97 in; F_nc,LTB = [1 − 0.5(264 − 101.02)/(407.97 − 101.02)](50) = [1 − 0.5(0.53097)](50) (36.726 with the rounded values above; the engine
  // 36.728) ksi (< F_nc,FLB 46.739). GS14 = 7.3845/36.728 = 0.2011. With η = 1.05, f_max,j and f_bu,gov are both × 1.05 (γ_e 4.6294 = 4.8609/1.05),
  // so γ_e f_bu,gov and F_nc are unchanged: 7.7537/36.728 = 0.2111. (Before SBLTB, F_yr = 35: L_r = 344.84 in, F_nc = [1 − 0.3(162.98/243.82)](50)
  // = 39.973 ksi, GS14 0.1847 and 0.1940.)
  const a = W.SBDConstrUI.build({ P: J(proj(false)), g: 0, src: 'project' }), b = W.SBDConstrUI.build({ P: J(proj(true)), g: 0, src: 'project' });
  const ra = a.rows.find(r => /77\.00/.test(r.name)), rb = b.rows.find(r => /77\.00/.test(r.name)), gs = r => r.checks.find(c => c.id === 'GS14' && c.key === 'buckling');
  near(ra.Mc, 685.02, 0.01, 'M_c AASHTO'); near(rb.Mc, 719.28, 0.01, 'M_c RIDOT'); near(gs(ra).ratio, 0.2011, 1e-4, 'GS14 AASHTO'); near(gs(rb).ratio, 0.2111, 1e-4, 'GS14 RIDOT');
  near(ra.ltC.npr.K, 1.612, 1e-9, 'K'); near(ra.ltC.npr.ge, 4.8609, 1e-4, 'γ_e'); near(rb.ltC.npr.ge, 4.6294, 1e-4, 'γ_e RIDOT'); near(ra.ltC.Fnc, 36.728, 1e-3, 'F_nc AASHTO'); near(rb.ltC.Fnc, 36.728, 1e-3, 'F_nc RIDOT (η cancels)');
  // overhang brackets, exterior: w_u = γ_DC(0.28125) + γ_CL(0.025 + 0.085 + 0.025 + 0.125 + 0.050) = 0.81656 (η 1) → 1.3125(0.28125) + 1.575(0.31) = 0.85739 kip/ft
  const oa = W.SBDConstrUI.build({ P: J(proj(false, true)), g: 0, src: 'project' }).oh, ob = W.SBDConstrUI.build({ P: J(proj(true, true)), g: 0, src: 'project' }).oh;
  near(oa.wu, 0.81656, 1e-5, 'w_u'); near(ob.wu, 0.85739, 1e-5, 'w_u η'); near(ob.Pl, 1.575 * 3 * 36 / 54, 1e-9, 'P_ℓ');
  // saved bracket factors: kept, unused, flagged
  const P = proj(true, true); P.constr = { oh: { ...C.OH_DEF, gam: { dc: 1.25, cl: 1.5 } } };
  assert.equal(JSON.stringify(W.SBDConstrUI.ohOldGam(P).map(q => q.k)), '["dc","cl"]'); near(W.SBDConstrUI.build({ P: J(P), g: 0, src: 'project' }).oh.wu, 0.85739, 1e-5, 'saved γ not used');
  assert.equal(W.SBDConstrUI.ohOldGam(proj(false, true)).length, 0);
  // Shear GS16 at x = 0.01 ft: V_u = 1.25(54.821) = 68.53 → 1.3125(54.821) = 71.95 kip
  near(W.SBDShearUI.build({ P: J(proj(true)), g: 0, src: 'analysis' }).stations[0].VuC, 71.954, 1e-3, 'V_u deck placement');   // A2 (2026-11-19): haunch and SIP forms with the pier segments' 18 in top flanges: 71.952 → 71.954
  // Cross-frames: bracing M_u = 1.25M_DC1 + 1.5M_CL = 1339.7 → × 1.05 = 1406.7 kip-ft (x = 321.0 ft)
  assert.equal(W.SBDFramingUI.build({ P: J(proj(false)), g: 0 }).I.p.sb.Mu, 1339.7); assert.equal(W.SBDFramingUI.build({ P: J(proj(true)), g: 0 }).I.p.sb.Mu, 1406.7);
  // Splices, deck placement combination: γ × η in the engine (OWN_K.cn), the factors shown unchanged
  const sp = W.SBDSplicesUI.build({ P: J(proj(true)), g: 0, src: 'analysis' }), con = sp.list[0].R.combos.find(c => c.type === 'con');
  near(con.fac.DC1, 1.3125, 1e-12, 'splice γ_DC'); near(con.fac.CL, 1.575, 1e-12, 'splice γ_CL'); near(con.M, -322.48125, 1e-6, 'splice M (−307.125 × 1.05)');   // A2 (2026-11-19): haunch and SIP forms with the pier segments' 18 in top flanges: −307.25 × 1.05 = −322.6125 before
});
