// ADDIA (2026-12-09; engineer, F-5): Auto design sizes the diaphragms (crossframes.dia.on = 'yes'): the lightest channel or rolled W of the
// lists (CF_CH and CF_DIA together, nominal area) per bay depth group passing CFD and CFE on every girder, and the bolts per end (as entered
// first, then more up to 8, then two lines). engine/autodesign.js sizeDetails.
//   1. The variable is no longer forced to Lock with diaphragms on.
//   2. Auto on the built-in project with a channel diaphragm: the shape found passes CFD, CFE, CF10, CF11 on every girder, and no lighter
//      shape of the lists passes with the connection found (hand check: the next lighter candidate fails on some girder).
//   3. Lock keeps the diaphragm inputs exactly.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = p => path.join(ROOT, 'apps/steel-bridge', p);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js',
  'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/splices.js', 'ui/flexure.js', 'ui/rating.js', 'ui/welds.js', 'ui/constructibility.js', 'engine/splplace.js', 'engine/autodesign.js'].map(E));
const AD = W.SBDAutoDesign, M = W.SBDModel, XC = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
const sized = (P, vars) => { P.autodesign = { ...(P.autodesign || {}), mode: 'refine', vars }; const S = AD.settings(P); const it = AD.sizeDetails(J(P), S, {}); let s; while (!(s = it.next()).done); return s.value; };
const OK = ['pass', 'na', 'adv', 'warn'];
const ok = (P, ids, re) => P.girders.every((g, gi) => { const X = W.SBDFramingUI.build({ P, g: gi }); return !X.err && X.C && X.C.every(c => !ids.includes(c.id) || c.items.every(it => (re && !re.test(String(it.loc || ''))) || (OK.includes(it.st) && !(it.r > 1 + 1e-9)))); });
const proj = () => { const P = M.defaultProject(); W.SBDFramingUI.ensure(P); P.crossframes.dia = { ...P.crossframes.dia, on: 'yes', shape: 'MC18x42.7' };
  // a pair of 8 × 3/4 in connection plates (locked below): with the default single 6 × 1/2 in plate β_sec governs the torsional brace stiffness
  // (6.7.4.2.2) of every partial-depth diaphragm of the lists on this 62 in girder, which no shape can fix
  Object.assign(P.stiffeners.transverse.types.B, { sides: '2', bt: 8, tp: 0.75 });
  P.girders.forEach(g => g.segments.forEach(s => { s.D = 36; }));   // a 36 in web: the least depth 0.75d (6.7.4.2) is within the lists (W30x99); at 62 in no shape of the lists is deep enough
  return P; };
const LOCKS = { tsB_b: { mode: 'lock' }, tsB_t: { mode: 'lock' } };

test('ADDIA: the cross-frame variable is not forced to Lock with diaphragms on', () => {
  const S = AD.settings(proj()); assert.equal(S.V.cf.mode, 'auto'); assert.ok(!S.V.cf.forced, String(S.V.cf.forced || ''));
});

test('ADDIA: Auto sizes the diaphragm: the shape found passes, the next lighter one does not', () => {
  const P = proj(), R = sized(P, { ...LOCKS, cf: { mode: 'auto' } }), Q = R.Q, q = Q.crossframes.dia, row = R.rows.find(r => r.id === 'cf');
  assert.ok(row, 'a Diaphragms row: ' + JSON.stringify(R.notes)); assert.equal(row.label, 'Diaphragms');
  // hand check: d_g = 36 + flanges, least depth 0.75d = 28.41 in: W27x84 (d = 26.70 in) is short, W30x99 (29.70 in) the lightest deep enough;
  // SBPSB (2026-12-31): 0.8 of the girder depth is 0.8(37.875) = 30.30 in. W30x99 (29.70 in) is under it: C = 3.6, M_br 381 kip-in; W33x118 (32.90 in) is over it:
  // C = 2.4, M_br 257 kip-in. The bolt counts are searched first (4, then 5, …): with 5 bolts W30x99 fails (bolt ratio 1.04) and W33x118 is the lightest that
  // passes. Before (0.8 of the web, 28.80 in: C = 2.4 for both): W30x99 with 6 bolts
  assert.equal(row.value, 'W33x118; 5 bolts per end'); assert.equal(q.shape, 'W33x118'); assert.equal(+q.nb, 5);
  assert.ok(ok(Q, ['CFD', 'CFE', 'CF10', 'CF11']), 'the design found passes CFD, CFE, CF10, CF11');
  const area = s => 2 * s[2] * s[3] + (s[1] - 2 * s[3]) * s[4], cand = [...XC.CF_CH, ...XC.CF_DIA].sort((a, b) => area(a) - area(b) || a[1] - b[1]);
  const i = cand.findIndex(s => s[0] === q.shape); assert.ok(i >= 0, q.shape);
  for (const s of cand.slice(0, i)) { const T = J(Q); T.crossframes.dia.shape = s[0]; assert.ok(!ok(T, ['CFD', 'CFE']), `${s[0]} (lighter) should fail`); }
});

test('ADDIA: Lock keeps the diaphragm inputs', () => {
  const P = proj(), R = sized(P, { ...LOCKS, cf: { mode: 'lock' } }); assert.deepEqual(J(R.Q.crossframes.dia), J(P.crossframes.dia)); assert.ok(!R.rows.some(r => r.id === 'cf'));
});
