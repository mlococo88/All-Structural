// Light Pole and Sign Post: LPFX — the shaft flexure design line in check mode (bars entered by the user) must not say φM_n ≥ M_u when the
// bars are short. Same section and bars, two moments: the text follows the check. Display only.
//   node tests/engine/run.mjs lightpole-check-mode-text
import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import { lpEngine, lpDefaultInp } from './lp-source.mjs';

const line = (over, Mu) => { const lp = lpEngine(), inp = { ...lpDefaultInp(), b: 2, shaftShape: 'round', cover: 3, minSteel: 'half', fc: 4000, fy: 60000, ...over };
  const reo = lp.call('designRebar', inp, Mu, 1000, 500), h = lp.call('rebarWorkedHTML', reo, inp, Mu, 1000, 500);
  return { L: reo.long, t: (h.match(/<p class="eq-result">(?:(?!<\/p>)[\s\S])*longitudinal bars(?:(?!<\/p>)[\s\S])*<\/p>/) || [''])[0] }; };

test('LPFX: check mode, (4) #4 bars: "Provide ... ≥" only when the bars are enough', () => {
  const man = { rebarMode: 'manual', manBarSize: '#4', manBarN: 4, manTieBar: '#3', manTieS: 12 };
  const bad = line(man, 111341), ok = line(man, 10000);
  assert.ok(bad.L.phiMn < 111341 && bad.L.checks.flex === false); assert.match(bad.t, /Entered: \(4\) #4/); assert.match(bad.t, /&lt; M_u = 111,341/); assert.match(bad.t, /NG/); assert.doesNotMatch(bad.t, /≥|Provide/);
  assert.ok(ok.L.checks.flex); assert.match(ok.t, /Provide \(4\) #4/); assert.match(ok.t, /≥ M_u = 10,000/); assert.doesNotMatch(ok.t, /NG/);
});

test('LPFX: design mode text unchanged', () => {
  const d = line({ rebarMode: 'auto' }, 60000); assert.ok(d.L.phiMn >= 60000);
  assert.match(d.t, /^<p class="eq-result">Provide \(\d+\) #\d+ longitudinal bars — φM_n = [\d,]+ lb·ft ≥ M_u = 60,000 lb·ft\.<\/p>$/);
});
