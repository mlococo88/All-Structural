// apps/ps-bridge 2026-12-01 (PSAD-H, the engineer's "Do all your recommendations" of 2026-12-01: shipping and handling limits as settings):
// engine/autodesign.js shipWhy, shipOf; settings.shipW (kip), shipL (ft); blank = none.
//   1. blank: no limit (the run as before);
//   2. a weight limit below the PCI BT-72's girder: that section not searched (its reason: the shipping weight with value / limit), every
//      candidate's heaviest girder within the limit; the girder weight = w_sw × L_g by hand;
//   3. a length limit below the girder: no section searched, the reason named.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', ...PBDF, ...['sections', 'md-strands', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'autodesign'].map(n => path.join(APP, `engine/${n}.js`)),
  path.join(APP, 'ui/vizkit.js'), path.join(APP, 'ui/strands.js'));
const M = W.PSBModel, B = W.PSBBridge, AD = W.PSBAutoDesign, J = v => JSON.parse(JSON.stringify(v));
const load = P => M.importJSON(M.exportJSON(P)).project;
const fewer = o => Object.assign(o, { fracs: [0.40, 0.45] });

test('Auto design PSAD-H: blank = no limit', () => {
  const o = AD.settings({}); assert.ok(Number.isNaN(o.shipW) && Number.isNaN(o.shipL));
  const P = load(M.newProject()); assert.equal(AD.shipWhy(P, 0, 'PCI BT-72', AD.settings(P)), null);
});

test('Auto design PSAD-H: a girder weight limit rules out the heavier sections; the candidates within it', () => {
  const P = load(M.newProject()), b = B.effBase(P, 0), g = B.typeLines(P, 0)[0], inp = AD.lineInputs(P, 0, g, b), gg = girderGrossOf(inp);
  const Lg = inp.L + 2 * (+b.opt.endOh || 0) / 12, Wg = gg.wsw * Lg;   // PCI BT-72: w_sw = A / 144 × w_c,load
  assert.ok(Math.abs(gg.wsw - gg.A / 144 * (+inp.mat.wcLoad || +inp.mat.wc)) < 1e-12);
  P.autodesign = { shipW: Math.floor(Wg) - 1 }; const o = fewer(AD.settings(P));
  const sh = AD.shipWhy(P, 0, 'PCI BT-72', o); assert.ok(sh && /Shipping weight/.test(sh.n)); assert.ok(Math.abs(sh.r - Wg / o.shipW) < 1e-9);
  const R = AD.runSync(P, o), sp = R.spans[0], e72 = sp.sections.find(e => e.name === 'PCI BT-72');
  if (e72) { assert.equal(e72.pass, false); const q = AD.reason(e72.types[0].res); assert.ok(/Shipping weight/.test(q.n) && q.r > 1, JSON.stringify(q)); }
  assert.ok(sp.cands.length >= 1, 'a lighter section passes'); sp.cands.forEach(c => c.types.forEach(t => assert.ok(AD.shipOf(t.res.best).W <= o.shipW + 1e-9, `${c.name} within the limit`)));
  console.log(`       (new project: PCI BT-72 girder ${inp.L} ft + 2 × ${+b.opt.endOh || 0} in: w_sw = ${gg.A} / 144 × ${+inp.mat.wcLoad || +inp.mat.wc} = ${gg.wsw.toFixed(4)} kip/ft × ${Lg.toFixed(2)} ft = ${Wg.toFixed(1)} kip; limit ${o.shipW} kip → ruled out (${sh.r.toFixed(3)}); candidates ${sp.cands.map(c => `${c.name} ${Math.max(...c.types.map(t => AD.shipOf(t.res.best).W)).toFixed(1)} kip`).join(', ') || 'none'})`);
});

test('Auto design PSAD-H: a girder length limit below the girder: no section searched, the reason named', () => {
  const P = load(M.newProject()); P.autodesign = { shipL: 100 }; const R = AD.runSync(P, fewer(AD.settings(P))), sp = R.spans[0];
  assert.equal(sp.cands.length, 0); assert.ok(sp.sections.length > 0);
  sp.sections.forEach(e => { const q = AD.reason(e.types[0].res); assert.ok(/Shipping length/.test(q.n) && Math.abs(q.r - 1.2) < 1e-9, JSON.stringify(q)); });
  assert.ok(R.runs <= B.typeLines(P, 0).length + B.typeLines(P, 1).length, 'only the current design of each line is run (no search)');
});
function girderGrossOf(inp) { return W.girderGross(inp); }
