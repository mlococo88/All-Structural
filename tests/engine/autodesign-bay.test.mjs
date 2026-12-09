// ADBAY (2026-12-09; engineer, F-6): with the Stiffeners tab set to per-bay spacing, Auto design sets each bay of each girder on its own:
// the fewest evenly spaced intermediate stiffeners passing the shear checks (6.10.9), TS4 and TS5 in the bay. engine/autodesign.js sizeDetails.
//   1. The variable is no longer forced to Lock for per-bay spacing (only an unstiffened web is).
//   2. Auto on the built-in project (per-bay mode, no entries): every bay of every girder gets an entry; the shear checks and TS4/TS5 pass
//      on every girder; in each bay with n > 0, one stiffener fewer fails in that bay (the fewest).
//   3. Uniform projects keep the uniform search (no layout.bays written); Lock keeps the entries.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = p => path.join(ROOT, 'apps/steel-bridge', p);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js',
  'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/splices.js', 'ui/flexure.js', 'ui/rating.js', 'ui/welds.js', 'ui/constructibility.js', 'engine/splplace.js', 'engine/autodesign.js'].map(E));
const AD = W.SBDAutoDesign, M = W.SBDModel, J = o => JSON.parse(JSON.stringify(o));
const LOCKS = { tsA_b: { mode: 'lock' }, tsA_t: { mode: 'lock' }, tsB_b: { mode: 'lock' }, tsB_t: { mode: 'lock' }, cf: { mode: 'lock' } };
const sized = (P, vars) => { P.autodesign = { ...(P.autodesign || {}), mode: 'refine', vars: { ...LOCKS, ...vars } }; const S = AD.settings(P); const it = AD.sizeDetails(J(P), S, {}); let s; while (!(s = it.next()).done); return s.value; };
const OK = ['pass', 'na', 'adv', 'warn'];
const tsX = it => { const m = /at (-?[\d.]+) ft \(Type/.exec(String(it.loc || '')); return m ? +m[1] : NaN; };
const bayOk = (B, a, b) => B.stations.every(r => r.x < a - 0.01 || r.x > b + 0.01 || r.checks.every(c => !c.inUse || !(c.ratio > 1 + 1e-9)))
  && (B.tsC || []).every(c => !['TS4', 'TS5'].includes(c.id) || c.items.every(it => { const x = tsX(it); return !(x >= a - 0.01 && x <= b + 0.01) || (OK.includes(it.st) && !(it.r > 1 + 1e-9)); }));
const build = (Q, gi) => { const A = W.SBDShearUI.fromAnalysis(Q, gi); return W.SBDShearUI.build({ P: Q, g: gi, pl: A.pl }); };
const proj = () => { const P = M.defaultProject(); P.stiffeners = P.stiffeners || M.defaultStiffeners(); Object.assign(P.stiffeners.layout, { mode: 'bays', bays: [] }); return P; };

test('ADBAY: the spacing variable is not forced to Lock for per-bay spacing; an unstiffened web is', () => {
  assert.equal(AD.settings(proj()).V.tsSp.mode, 'auto');
  const P = proj(); P.stiffeners.layout.web = 'unstiffened'; assert.match(String(AD.settings(P).V.tsSp.forced || ''), /unstiffened/);
});

test('ADBAY: Auto sets every bay of every girder to the fewest stiffeners that pass', () => {
  const R = sized(proj(), { tsSp: { mode: 'auto' } }), Q = R.Q, ly = Q.stiffeners.layout, row = R.rows.find(r => r.id === 'tsSp');
  assert.ok(row, 'a row: ' + JSON.stringify(R.notes)); assert.equal(row.label, 'Transverse stiffeners per bay');
  let fewer = 0;
  Q.girders.forEach((g, gi) => { const B = build(Q, gi); assert.ok(!B.err, B.err);
    B.bays.forEach(bay => { assert.ok(bay.set, `bay ${bay.a}-${bay.b} has an entry`); assert.ok(bayOk(B, bay.a, bay.b), `G${gi + 1} bay ${bay.a}-${bay.b} passes with n = ${bay.n}`);
      if (bay.n > 0) { const T = J(Q), e = T.stiffeners.layout.bays.find(z => +z.g === B.gm.gNo && Math.abs(z.a - bay.a) < 0.02 && Math.abs(z.b - bay.b) < 0.02); e.n = bay.n - 1;
        assert.ok(!bayOk(build(T, gi), bay.a, bay.b), `G${gi + 1} bay ${bay.a}-${bay.b}: n − 1 = ${bay.n - 1} should fail`); fewer++; } }); });
  assert.equal(row.value, '19 intermediate stiffeners in 16 bays (per girder)'); assert.equal(fewer, 16, 'every bay needs at least one stiffener here');
});

test('ADBAY: uniform spacing keeps the uniform search; Lock keeps the per-bay entries', () => {
  const U = M.defaultProject(), RU = sized(U, { tsSp: { mode: 'auto' } }); assert.ok(!(RU.Q.stiffeners.layout.bays || []).length, 'no per-bay entries written');
  const P = proj(); P.stiffeners.layout.bays = [{ g: 1, a: 0, b: 25, n: 3, e0: 0, e1: 0 }]; const R = sized(P, { tsSp: { mode: 'lock' } });
  assert.deepEqual(J(R.Q.stiffeners.layout), J(P.stiffeners.layout));
});
