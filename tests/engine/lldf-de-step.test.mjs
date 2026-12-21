// DEFL (2026-12-21, engineer: "reword it, only show the floor when it applies"; display only): shared/lldf.js extSteps, the step
// 'd_e used in the e-factors' of a beam-slab exterior girder. The −1.0 ft floor (AASHTO LRFD 10th Ed. Table 4.6.2.2.2d-1, range
// −1.0 ≤ d_e ≤ 5.5 ft) is written as max(d_e, −1.0) only when d_e < −1.0 ft; otherwise the step shows d_e as is. No value changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const ENG = f => path.join(ROOT, 'apps/steel-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', 'lldf.js', ENG('model.js'), ENG('sections.js'), ENG('owners.js'), ENG('lldf.js'), ENG('loads.js'));
const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/projects/sbd2-loads/builtin_AASHTO.json'), 'utf8'));
const run = fn => { const df = JSON.parse(JSON.stringify(fx.df)); if (fn) fn(df.bridge); const R = W.SBDLoads.compute(df.bridge, df), m = R.regions[0].members[0];
  return { m, st: m.steps.find(s => /\.de$/.test(s.id)) }; };
const txt = s => W.SharedSteps.line(s, false);

test('DEFL: d_e within the range: shown as is (no max)', () => {
  const { m, st } = run(); assert.ok(m.de0 >= -1.0); assert.equal(st.value, m.de0);
  assert.equal(txt(st), `d_e = ${m.de0.toFixed(2)} ft`); assert.match(st.label, /the actual value/); assert.match(st.note, /used as is/);
});

test('DEFL: d_e below −1.0 ft: limited, the max() shown', () => {
  const { m, st } = run(b => { b.ohL = 0.25; b.ohR = 0.25; });
  assert.ok(m.de0 < -1.0, `d_e ${m.de0}`); assert.equal(m.de, -1.0);
  assert.equal(txt(st), `d_e = max(d_e, -1.0) = max(${m.de0.toFixed(2)}, -1.0) = -1.00 ft`); assert.match(st.label, /limited to −1\.0 ft/);
  near(m.eM, 0.77 - 1 / 9.1);
});
function near(a, b) { assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`); }
