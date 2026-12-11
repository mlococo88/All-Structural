// apps/ps-bridge LV-3-D1 (2026-12-01; fixlog/ps-bridge.md): the range check AP-B (engine/applicability.js) does not FAIL N_b = 3 or S > 16 ft
// where the lever rule is applied (engine/lldf-lever.js, df.lv): those items are information ("outside the equation range: lever rule used",
// level 'note', linked to the steps ld.lv.*). Any other item outside its range still FAILs. Made-up bridges (PCI BT-72).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'applicability', 'shear-sp', 'reltension', 'holddown', 'pierblock', 'rating-along', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'worked'];
const W = loadShared('steps.js', 'lldf.js', ...PBDF, ...ENG.map(n => path.join(APP, `engine/${n}.js`))), M = W.PSBModel, AP = W.PSBApplic;
const J = v => JSON.parse(JSON.stringify(v));
const cell = (P, g) => { const B = W.PSBBridge, k = P.types.findIndex((t, i) => B.typeLines(P, i).includes(g)); const i = W.PSBDesign.cellInputs(P, k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const bridge = (nb, bays, oh, L, f) => { const P = M.newProject(); P.xs.nb = nb; P.xs.bays = bays.slice(); P.xs.ohL = P.xs.ohR = oh; P.spans.lengths = [L]; if (f) f(P); return M.importJSON(M.exportJSON(P)).project; };
const item = (R, key) => R.ap.items.find(q => q.key === key);

test('LV-3-D1: N_b = 3 and S > 16 ft with the lever rule: NOTE, not FAIL, on every girder line; linked to ld.lv.*', () => {
  for (const [name, P, keys] of [['nb3', bridge(3, [9, 9], 3, 90), ['Nb']], ['s17', bridge(5, [17, 17, 17, 17], 4, 130), ['S']], ['nb3s17', bridge(3, [17, 17], 4, 130), ['Nb', 'S']]]) {
    for (let g = 1; g <= P.xs.nb; g++) {
      const { R } = cell(P, g); assert.ok(R.df.lv, `${name} G${g}: lever rule applied`);
      for (const k of keys) {
        const q = item(R, k); assert.equal(q.ok, false, `${name} G${g} ${k} outside`);
        assert.equal(q.level, 'note', `${name} G${g} ${k}: note`); assert.match(q.note, /lever rule used/); assert.match(q.note, /§ld\.lv\.(Nb|S)/);
        assert.equal(q.link, k === 'Nb' ? 'ld.lv.Nb' : 'ld.lv.S');
      }
      assert.equal(R.ap.bad.length, 0, `${name} G${g}: nothing FAILs`); assert.equal(R.ap.level, 'note');
      assert.ok(!R.checks.some(c => c.n === AP.NAME), `${name} G${g}: no applicability check`);
      // the linked steps exist
      const S = W.PSBWorked.loads(cell(P, g).i, R).steps.map(s => s.id);
      keys.forEach(k => assert.ok(S.includes(k === 'Nb' ? 'ld.lv.Nb' : 'ld.lv.S'), `${name} G${g}: step for ${k}`));
    }
  }
});

test('LV-3-D1: another item outside its range still FAILs with the lever rule (N_b = 3, L = 250 ft); without the lever rule N_b = 3 still FAILs', () => {
  const { R } = cell(bridge(3, [9, 9], 3, 250), 2);
  assert.equal(item(R, 'Nb').level, 'note'); assert.equal(item(R, 'L').ok, false); assert.equal(item(R, 'L').level, 'fail');
  assert.equal(R.ap.bad.map(q => q.key).join(), 'L'); assert.ok(R.checks.some(c => c.n === AP.NAME && !c.pass));
  // the same girder with no lever rule in its factors (df.lv absent): N_b = 3 FAILs as before
  const c = cell(bridge(3, [9, 9], 3, 90), 2), q = AP.of(c.i, Object.assign({}, c.R, { df: Object.assign({}, c.R.df, { lv: undefined }) }));
  assert.equal(q.items.find(z => z.key === 'Nb').level, 'fail'); assert.equal(q.level, 'fail');
});
