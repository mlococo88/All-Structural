// Steel Bridge UNSTF-AD (2026-12-03, engineer decision): Auto design's detail sizing (engine/autodesign.js sizeDetails) does not size the
// intermediate stiffener (type A) when the web is set to unstiffened (stiffeners.layout.web === 'unstiffened'): the Shear tab then has
// connection plates only, so type A's checks passed vacuously and the smallest plate was proposed (fixlog UNSTF, open item). Type A keeps
// its entered plate and the details table says "not sized"; the connection plate (type B) is still sized.
//   CHECK CASE: the default project, web unstiffened, type A entered 6 × 1/2 in, every detail variable locked except tsA_b, tsA_t, tsB_b,
//   tsB_t (auto). Before: type A sized to the least plate area of the list (3 × 5/16 in: TS1–TS3 had no type A row). After: type A
//   6 × 1/2 in kept, row "Intermediate stiffener (type A): not sized"; type B: a sized row as before. With the web stiffened, type A is
//   sized as before (a sized row, not "not sized").
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
// the scripts of autodesign.test.mjs adWindow() (not imported: importing it would register and run its tests again)
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'vehicles.js', 'moving-load.js', ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js',
  'engine/rating.js', 'engine/welds.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/splices.js', 'ui/flexure.js', 'ui/rating.js', 'ui/welds.js', 'engine/splplace.js', 'engine/autodesign.js'].map(E)), AD = W.SBDAutoDesign, M = W.SBDModel, J = o => JSON.parse(JSON.stringify(o));
const LOCKED = ['cf', 'tsSp', 'bsA_n', 'bsA_b', 'bsA_t', 'bsB_n', 'bsB_b', 'bsB_t', 'scP', 'scN', 'weld', 'splPl'];
function run(web) {
  const P = J(M.defaultProject()); P.stiffeners = P.stiffeners || M.defaultStiffeners(); P.stiffeners.layout.web = web;
  Object.assign(P.stiffeners.transverse.types.A, { bt: 6, tp: 0.5 });
  P.autodesign = { vars: Object.fromEntries(LOCKED.map(k => [k, { mode: 'lock' }]).concat(['tsA_b', 'tsA_t', 'tsB_b', 'tsB_t'].map(k => [k, { mode: 'auto' }]))) };
  const S = AD.settings(P), Q = J(P), it = AD.sizeDetails(Q, S, { L0: AD.layoutOf(P), ll: new Map() }); let r; while (!(r = it.next()).done); return r.value;
}

test('UNSTF-AD: an unstiffened web: type A not sized (kept as entered), type B sized; a stiffened web: type A sized', () => {
  const u = run('unstiffened'), A = u.rows.find(q => q.id === 'tsA'), B = u.rows.find(q => q.id === 'tsB');
  assert.ok(A, JSON.stringify(u.rows)); assert.equal(A.value, 'not sized'); assert.match(A.how, /Unstiffened/);
  assert.equal(u.Q.stiffeners.transverse.types.A.bt, 6); assert.equal(u.Q.stiffeners.transverse.types.A.tp, 0.5);
  assert.ok(B && B.value !== 'not sized', 'type B sized'); assert.ok(!u.notes.some(n => /Intermediate stiffener/.test(n)));
  const s = run('stiffened'), As = s.rows.find(q => q.id === 'tsA');
  assert.ok(As && As.value !== 'not sized' && /×/.test(As.value), JSON.stringify(s.rows));
});
