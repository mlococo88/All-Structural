// ADCPF / ADTDIA / W18 (2026-12-10; engineer: "fix the diaphragm sizes so auto design passes"): engine/autodesign.js, engine/crossframes.js.
//   1. ADCPF: with diaphragms on, Auto design sizes the bearing stiffener no narrower than the end diaphragm bolts need (the CFE connection
//      plate fit, 6.13.2.6.6: t_w/2 + b_t − e_out ≥ e_min), so a 3 1/2 in stiffener with the bolt line 3 1/2 in from the web is widened and
//      the plate fit then passes; a locked width is kept.
//   2. ADTDIA: a run of one girder type of several sizes the diaphragm (typeOpt details 'cf', the 'cf' variable not locked), and Apply
//      (applyType, applyJoint) writes the diaphragm with the plates (applyJoint keeps the cross-frames before for Undo).
//   3. The W18x46 … W18x65 added to the diaphragm list carry the AISC Shapes Database v16.0 dimensions (shared/aisc-w.js).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = p => path.join(ROOT, 'apps/steel-bridge', p);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', 'aisc-w.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js',
  'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/splices.js', 'ui/flexure.js', 'ui/rating.js', 'ui/welds.js', 'ui/constructibility.js', 'engine/splplace.js', 'engine/autodesign.js'].map(E));
const AD = W.SBDAutoDesign, M = W.SBDModel, XC = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
const sized = (P, vars) => { P.autodesign = { ...(P.autodesign || {}), mode: 'refine', vars }; const S = AD.settings(P); const it = AD.sizeDetails(J(P), S, {}); let s; while (!(s = it.next()).done); return s.value; };
const proj = () => { const P = M.defaultProject(); W.SBDFramingUI.ensure(P); P.crossframes.dia = { ...P.crossframes.dia, on: 'yes', shape: 'MC18x42.7', ecc: 3.5 };
  Object.assign(P.stiffeners.transverse.types.B, { sides: '2', bt: 8, tp: 0.75 });   // as autodesign-dia.test.mjs (β_sec)
  P.girders.forEach(g => g.segments.forEach(s => { s.D = 36; }));
  return P; };
const pfItems = (Q, id) => Q.girders.flatMap((g, gi) => { const X = W.SBDFramingUI.build({ P: Q, g: gi }); assert.ok(!X.err && X.C, String(X.err || ''));
  const c = X.C.find(q => q.id === id); return c ? c.items.filter(it => /^Connection plate fit: bolt line/.test(String(it.loc || ''))) : []; });

test('ADCPF: a bearing stiffener too narrow for the end diaphragm bolts is widened, and the plate fit passes', () => {
  const P = proj(); P.stiffeners.bearing.types.A = { ...P.stiffeners.bearing.types.A, bt: 3.5 };
  const before = pfItems(P, 'CFE'); assert.ok(before.length && before.some(it => it.st === 'fail'), 'the 3 1/2 in stiffener fails the plate fit: ' + JSON.stringify(before.map(it => it.cells)));
  // hand check: e_out = 3.50 in (one bolt line), e_min = 1 1/8 in (7/8 in bolt), t_w = the thinnest web; b_t ≥ 3.50 + 1.125 − t_w/2
  const tw = Math.min(...P.girders.flatMap(g => g.segments.map(s => +s.tw))), bMin = 3.5 + 1.125 - tw / 2;
  const R = sized(P, { tsB_b: { mode: 'lock' }, tsB_t: { mode: 'lock' }, cf: { mode: 'lock' }, bsA_b: { mode: 'auto' }, bsA_t: { mode: 'auto' }, bsA_n: { mode: 'auto' } });
  const bt = +R.Q.stiffeners.bearing.types.A.bt; assert.ok(bt >= bMin - 1e-9, `b_t = ${bt} in ≥ ${bMin} in`);
  const after = pfItems(R.Q, 'CFE'); assert.ok(after.length && after.every(it => it.st === 'pass'), JSON.stringify(after.map(it => it.cells)));
  const row = R.rows.find(r => r.id === 'bsA'); assert.ok(row && /end diaphragm bolts need/.test(row.how), JSON.stringify(R.rows.map(r => r.id)) + ' ' + JSON.stringify(R.notes));
});

test('ADCPF: a locked bearing stiffener width is kept', () => {
  const P = proj(); P.stiffeners.bearing.types.A = { ...P.stiffeners.bearing.types.A, bt: 3.5 };
  const R = sized(P, { tsB_b: { mode: 'lock' }, tsB_t: { mode: 'lock' }, cf: { mode: 'lock' }, bsA_b: { mode: 'lock' }, bsA_t: { mode: 'lock' }, bsA_n: { mode: 'lock' } });
  assert.equal(+R.Q.stiffeners.bearing.types.A.bt, 3.5); assert.ok(!R.rows.some(r => r.id === 'bsAw'));
});

test('ADTDIA: runs of one type of several size the diaphragm; Apply writes it', () => {
  const P = proj(); P.girders = [J(P.girders[0]), { ...J(P.girders[0]), id: 'G2', label: 'Interior' }];
  assert.deepEqual(J(AD.typeOpt(P)), { oneLine: false, details: 'cf' });
  const Qt = AD.typeProject(J(P), 0); assert.notEqual((Qt.autodesign.vars.cf || {}).mode, 'lock', 'cf not locked with diaphragms on');
  assert.equal(Qt.autodesign.vars.bsA_b.mode, 'lock', 'the other bridge-wide details stay locked');
  const off = J(P); off.crossframes.dia.on = 'no'; assert.deepEqual(J(AD.typeOpt(off)), { oneLine: false, details: false });
  assert.equal(AD.typeProject(off, 0).autodesign.vars.cf.mode, 'lock');
  // sizeDetails with only 'cf' stops after the diaphragms: no stiffener rows
  const S = AD.settings(Qt), it = AD.sizeDetails(J(Qt), S, {}, 'cf'); let s; while (!(s = it.next()).done); assert.ok(s.value.rows.every(r => r.id === 'cf'), JSON.stringify(s.value.rows.map(r => r.id)));
  const dia = { ...P.crossframes.dia, shape: 'W24x55' }, c = { L: null, det: { inputs: { crossframes: { ...J(P.crossframes), dia } } } };
  const segs = J(P.girders[0].segments); assert.equal(c.det.inputs.crossframes.dia.shape, 'W24x55');
  const A = AD.applyJoint(P, { G: P.girders.map(g => ({ segments: segs })), CF: { ...J(P.crossframes), dia } });
  assert.equal(A.crossframes.dia.shape, 'W24x55'); assert.equal(A.undo.crossframes.dia.shape, 'MC18x42.7');
  const B = AD.applyJoint(P, { G: P.girders.map(g => ({ segments: segs })), CF: J(P.crossframes) }); assert.ok(!B.crossframes && !B.undo.crossframes, 'unchanged diaphragm: girders only, as before');
});

test('W18 diaphragm shapes: AISC Shapes Database v16.0 dimensions', () => {
  const A = W.SharedAiscW; assert.ok(A, 'shared/aisc-w.js loaded');
  for (const n of ['W14x22', 'W14x26', 'W18x35', 'W18x46', 'W18x50', 'W18x55', 'W18x60', 'W18x65']) { const s = XC.CF_DIA.find(q => q[0] === n), r = A.get(n);
    assert.ok(s && r, n); assert.deepEqual([s[1], s[2], s[3], s[4]], [r.d, r.bf, r.tf, r.tw], n); }
});
