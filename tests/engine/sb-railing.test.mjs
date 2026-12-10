// Steel Bridge Design: "Barrier weight from: Standard railing (MassDOT)" (SBRAIL, 2026-12-09; shared/railings.js; engine/loads.js edgeIn,
// edgeLoads). Checks:
//  - A project with no standard railing (absent bMode, every project saved before): the loads are the same with and without
//    shared/railings.js loaded, and its JSON exports byte-identical (nothing written).
//  - Hand check (built-in project: 5 girders at 9.5 ft, overhangs 3.25 ft, x̄_girders 22.25 ft, Σc² = 902.5 ft², MassDOT 3.5.3: an exterior
//    girder takes the pile-cap share P/N + P e c1/Σc², c1 = −19 ft), left deck edge, wearing surface in psf (the outline at the 3 in HMA):
//      before (entered 0.40 klf at b/2 = 0.75 ft):        G1 0.08 + 0.40(21.50)(19)/902.5            = 0.261053 klf; traffic face 1.500 ft
//      after  CF-MTL5 (0.66328 klf at x̄ = 9.2796/12 ft): G1 0.132656 + 0.66328(21.47667)(19)/902.5    = 0.432553 klf; traffic face 1.771 ft
//  - CP-MTL3 on safety curb: an error until the top rail is entered (its field: bRailW); entered: its own DC2 load at 7/12 ft.
//  - CT-MTL2 pilasters: 892/(1000 × 21) klf at the railing's centroid. S3-MTL4 on a sidewalk: an error without a sidewalk; with one,
//    only the 0.090 klf railing (no concrete load), worked in its own steps.
//  - Wearing surface entered as a thickness: the outline at it (CF-MTL5, 2 in: 0.64323 klf; N10MAX 2026-12-10: below Note 10's 0.644 klf, so 0.644 klf is used). JSON round trip of a preset project.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const ENG = ['engine/model.js', 'engine/legacy.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/inputcheck.js', 'ui/loads.js'].map(E);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'barrier.js', 'railings.js', ...ENG);
const W0 = loadShared('units.js', 'steps.js', 'lldf.js', 'barrier.js', ...ENG);   // without shared/railings.js
const J = o => JSON.parse(JSON.stringify(o));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const run = (Wx, P) => { const { b, p } = Wx.SBDLoads.fromModel(P, { girder: 0 }); return Wx.SBDLoads.compute(b, p); };
const per = (R, id) => R.dead.per.find(L => L.id === id);
const pre = (P, sd, o) => { const Q = J(P); Object.assign(Q.xs.edges[sd], { bMode: 'preset', ...o }); return Q; };

test('no standard railing: the same loads with and without shared/railings.js; an old project exports byte-identical', () => {
  for (const method of ['massdot', 'aashto', 'ridot']) {
    const P = W.SBDModel.defaultProject(); P.xs.dlMethod = method; const P0 = W0.SBDModel.defaultProject(); P0.xs.dlMethod = method;
    const d = R => J({ dc2: R.dead.dc2, dw: R.dead.dw, per: R.dead.per.map(L => [L.id, L.x, L.plf, L.r]), ll: R.ll });
    assert.deepEqual(d(run(W, P)), d(run(W0, P0)), method);
  }
  const M = W.SBDModel, P = M.defaultProject(); P.girders.forEach(g => { g.beffOv = false; });
  const txt = M.exportJSON(P), r = M.importJSON(txt); assert.equal(M.exportJSON(r.project), txt); assert.ok(!/bPreset|bRailW|bPil/.test(txt));
});

test('hand check: CF-MTL5 on the left edge, G1 share before 0.261053 and after 0.432553 klf; traffic face 1.500 → 1.771 ft', () => {
  const P = W.SBDModel.defaultProject(), R0 = run(W, P), R1 = run(W, pre(P, 'L', { bPreset: 'MD-CF-MTL5' }));
  assert.deepEqual(J(R1.errors || []), []);
  near(per(R0, 'barL').r[0], 0.261053, 5e-7, 'before'); near(R0.ll.L.r, 1.5, 0, 'face before');
  const L = per(R1, 'barL'); near(L.plf, 0.66328, 5e-6, 'w'); near(L.x, 9.279594 / 12, 1e-7, 'x̄'); near(L.r[0], 0.432553, 5e-7, 'after'); near(R1.ll.L.r, 21.25 / 12, 1e-12, 'face after');
  near(R1.dead.dc2[0] - R0.dead.dc2[0], 0.432553 - 0.261053, 1e-6, 'G1 DC2 change');
  const ids = R1.dead.steps.map(s => s.id); ['dl.load.barL', 'dl.load.barL.pre.S', 'dl.load.barL.pre.Ag', 'dl.load.barL.pre.xc', 'dl.load.barL.pre.b', 'dl.load.barL.pre.chk'].forEach(i => assert.ok(ids.includes(i), i));
  const Rt = run(W, (() => { const Q = J(P); Object.assign(Q.xs.ws, { mode: 'thk', thk: 2, gam: 0.14 }); return pre(Q, 'L', { bPreset: 'MD-CF-MTL5' }); })());
  near(per(Rt, 'barL').plf, 0.644, 1e-12, 'at the project HMA 2 in: the outline 0.64323 klf < Note 10 0.644 klf, Note 10 used (N10MAX, 2026-12-10)');
});

test('CP-MTL3: the top rail required (field bRailW), then its own load; CT-MTL2 pilasters; S3-MTL4 needs a sidewalk', () => {
  const P = W.SBDModel.defaultProject();
  const Rn = run(W, pre(P, 'R', { bPreset: 'MD-CP-MTL3-SC' })); assert.equal(Rn.errors.length, 1); assert.match(Rn.errors[0], /^Right deck edge: the metal top rail weight must be entered/);
  assert.equal(W.SBDInputCheck.loadsPath ? W.SBDInputCheck.loadsPath(Rn.errors[0], P) : 'xs.edges.R.bRailW', 'xs.edges.R.bRailW');
  const Rc = run(W, pre(P, 'R', { bPreset: 'MD-CP-MTL3-SC', bRailW: 0.02 })); near(per(Rc, 'barR').plf, 0.47604, 5e-6, 'CP concrete');
  const rl = per(Rc, 'brailR'); near(rl.plf, 0.02, 0, 'rail'); near(rl.x, Rc.dead.Wd - 7 / 12, 1e-9, 'rail point from the left edge');
  const Rt = run(W, pre(P, 'L', { bPreset: 'MD-CT-MTL2-SC', bPil: true })); near(per(Rt, 'bpilL').plf, 0.892 / 21, 1e-15, 'pilasters'); near(per(Rt, 'bpilL').x, per(Rt, 'barL').x, 1e-12, 'at the centroid');
  const Rs = run(W, pre(P, 'L', { bPreset: 'MD-S3-MTL4-SW' })); assert.ok(Rs.errors.some(e => /stands on a sidewalk/.test(e)), Rs.errors.join());
  const Q = pre(P, 'L', { bPreset: 'MD-S3-MTL4-SW' }); Q.xs.sidewalks.L = { ...(Q.xs.sidewalks.L || {}), w: 6, t: 8 };
  const Rw = run(W, Q); assert.deepEqual(J(Rw.errors || []), []); assert.equal(per(Rw, 'barL'), undefined, 'no concrete load'); near(per(Rw, 'brailL').plf, 0.09, 1e-15, 'S3 railing');
  assert.ok(Rw.dead.steps.some(s => s.id === 'dl.load.brailL.pre.wm'), 'its steps');
});

test('JSON round trip of a project with standard railings', () => {
  const M = W.SBDModel, P = pre(pre(M.defaultProject(), 'L', { bPreset: 'MD-CT-MTL2-SC', bPil: true, bPilSp: 20 }), 'R', { bPreset: 'MD-CP-MTL3-SC', bRailW: 0.025, bGam: 0.145 });
  const r = M.importJSON(M.exportJSON(P)); assert.equal(r.ok, true);
  ['L', 'R'].forEach(s => ['bMode', 'bPreset', 'bRailW', 'bPil', 'bPilSp', 'bGam'].forEach(k => assert.deepEqual(r.project.xs.edges[s][k], P.xs.edges[s][k], `${s}.${k}`)));
  const a = run(W, P), b = run(W, r.project); assert.deepEqual(J(a.dead.dc2), J(b.dead.dc2));
});
