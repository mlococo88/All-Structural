// CLLD (2026-12-10, §4): PS Bridge live-load deflection on the continuous unit (apps/ps-bridge/engine/lldef.js contModel / contSearch).
// Check case (fixlog/ps-bridge.md CLLD): the default girder on an 80-110-80 ft unit made continuous for composite loads, and the
// closed-form influence ordinates of two equal spans; parity with the shared moving-load engine (shared/moving-load.js), an independent
// stiffness-method analysis, at its 1/20-point stations.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared('vehicles.js', 'moving-load.js', ...files.map(f => path.join(APP, f)));
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
function bridge(spans) { const M = W.PSBModel, P = M.newProject(); P.spans.lengths = spans; if (spans.length > 1) P.spans.continuity = 'composite'; W.PSBBridge.fill(P); return M.importJSON(M.exportJSON(P)).project; }
function cellsOf(spans) { const P = bridge(spans); return W.PSBBridge.cells(P).filter(z => z.g === 2).map(c => { const i = W.PSBDesign.cellInputs(P, c.k, 2); return { c, i, R: W.PSBHoldDown.compute(J(i)) }; }); }
const span = (rows, s) => rows.find(r => r.R.fe && r.R.fe.s === s) || rows.find(r => (r.c.s || 1) === s);

test('CLLD: two equal spans, closed-form influence ordinates (EI = 1, L = 100 ft)', () => {
  const M = W.PSBLLDef.contModel([100, 100], 1, 1), L = 1200;
  // unit load at midspan of the loaded span: M_B = −3PL/32, Δ = 23 P L³ / 1536 EI
  near(M.ord(L / 2, L / 2), 23 * L ** 3 / 1536, 1e-6 * L ** 3, 'loaded span, midspan');
  // unit load at midspan of the other span: Δ(L/2) = M_B L² / 16 EI = −3 L³ / 512 EI (upward)
  near(M.ord(L / 2, L + L / 2), -3 * L ** 3 / 512, 1e-6 * L ** 3, 'unloaded span, midspan');
  // the supports do not move
  assert.equal(M.ord(L / 2, 0), 0); near(M.ord(0, L / 2), 0, 1e-9, 'x = 0'); near(M.ord(L, L / 2), 0, 1e-6, 'x = L');
});

test('CLLD check case: 80-110-80 ft, default girder (per-lane deflections, in)', () => {
  const rows = cellsOf([80, 110, 80]), r1 = span(rows, 1), r2 = span(rows, 2);
  for (const [r, a, b, a0, d] of [[r1, 0.2106, 0.1351, 0.2841, 0.1074], [r2, 0.3741, 0.2623, 0.7649, 0.1908]]) {
    const q = r.R.lldef;
    assert.ok(q.cont, 'worked on the continuous unit');
    near(q.a.d, a, 6e-4, 'case (a)'); near(q.b.d, b, 6e-4, 'case (b)'); near(q.ss.per, a0, 6e-4, 'before (simple span)');
    near(q.d, d, 6e-4, 'per girder'); near(q.d, q.g * Math.max(q.a.d, q.b.d), 1e-12, 'g_Δ max(a, b)');
    assert.equal(r.R.cam.dLL, q.d); assert.ok(q.d < q.g * q.ss.per, 'continuity reduces the deflection');
  }
});

test('CLLD: parity with the shared moving-load engine (continuous units)', () => {
  for (const sp of [[80, 110, 80], [100, 100]]) for (const { R } of cellsOf(sp)) {
    if (!R.fe) continue; const q = R.lldef;
    const spans = R.fe.spans.map((v, j) => j === R.fe.s - 1 ? R.L : v), H = W.SharedVehicles.build().presets['HL93-Truck'];
    const m = { spans, E: R.cp.Ecg, segs: [{ len: spans.reduce((a, v) => a + v, 0), I: R.cp.Ic }], stdLane: null, dirs: [1, -1], llf: 1, dfM: spans.map(() => 1), dfV: spans.map(() => 1), dfNeg: 0, step: 0.5, hStep: 1, simple: false, ilStatics: false,
      scanM: null, scanV: false, negX: [], axles: H.axles.map(a => [...a]), short: 'HL93-Truck', udl: { ...H.udl }, vK: H.vary.k, vMin: H.vary.min, vMax: H.vary.max, neglect: H.neglect, secondary: '', multi: false, mScale: 1, mHmin: 50, mFixed: 0, imp: { method: 'const', val: 1.33, S: 6.5, bal: false, onUdl: false } };
    const D = W.SharedMovingLoad.deflection(W.SharedMovingLoad.analyze(m, { vehicles: W.SharedVehicles.build().presets }), { mode: 'lrfd', DF: 1, useIM: true, neglect: true, byCase: true });
    let bT = 0, bL = 0; D.secs.forEach((s, si) => { if (s.k !== R.fe.s - 1) return; bT = Math.max(bT, -D.res[si].byC.T.dn); bL = Math.max(bL, -D.res[si].byC.L.dn); });
    // the shared engine samples 1/20 points only: ours is at least as large and within 0.5 %
    assert.ok(q.a.d >= bT - 1e-4 && q.a.d <= bT * 1.005, `${sp} span ${R.fe.s} (a): ${q.a.d} vs ${bT}`);
    assert.ok(q.b.d >= bL - 1e-4 && q.b.d <= bL * 1.005, `${sp} span ${R.fe.s} (b): ${q.b.d} vs ${bL}`);
  }
});

test('CLLD: a simple span is unchanged (120 ft)', () => {
  const [{ R }] = cellsOf([120]), q = R.lldef;
  assert.ok(!q.cont && !q.ss); near(q.a.d, 0.9993, 6e-4, 'case (a)'); near(q.d, 0.5097, 6e-4, 'per girder');
});
