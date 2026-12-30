// EXTOWN (engineer 2026-12-21, display only): "Exterior not less than interior" = Yes: the note beside a raised g_M / g_V says it is the
// interior girder's factor and gives the exterior girder's own value and what governs it. No factor changes.
// Since SBXMIN (2026-12-30) the app never asks for it (engine/loads.js fromModel passes extMin 'no'); this tests the engine branch kept for GirderDetail.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const ENG = f => path.join(ROOT, 'apps/steel-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', 'lldf.js', ENG('model.js'), ENG('sections.js'), ENG('owners.js'), ENG('lldf.js'), ENG('loads.js'));
const LD = W.SBDLldf, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
const run = (extMin, file = 'builtin_AASHTO') => { const df = JSON.parse(fs.readFileSync(path.join(ROOT, `tests/projects/sbd2-loads/${file}.json`), 'utf8')).df;
  df.extMin = extMin; return W.SBDLoads.compute(df.bridge, df); };

test('EXTOWN: built-in example, G1 raised: own values and governing method in the note', () => {
  const a = run('no').regions[0].members, b = run('yes').regions[0].members, m = b[0];
  near(m.gV, a[1].gV); near(m.own.V.g, a[0].gV);
  assert.equal(LD.ownText(m, 'V'), 'raised to interior; own value 0.8508 (rigid cross-section)');   // max(0.7750(0.9180), 0.8105)(1.0497)
  assert.equal(m.own.M, undefined); assert.equal(LD.ownText(m, 'M'), '');                            // own g_M 0.8105 > interior 0.7034
  const s = m.steps.find(q => /\.policy$/.test(q.id));
  assert.match(s.note, /^g_V = 0\.9636 is the interior girder's factor: G1's own g_V = 0\.8508 \(rigid cross-section\)/); assert.match(s.note, /Art\. 2\.5\.2\.7\.1 is a requirement on the exterior girder's load-carrying capacity \(checked on the Flexure tab\), not on its distribution factors/);   // SBEXC (2026-12-29); was "not an AASHTO requirement"
});

test('EXTOWN: no note with the setting off, nor on an interior girder', () => {
  run('no').regions.forEach(r => r.members.forEach(m => { assert.equal(m.own, undefined); assert.equal(LD.ownText(m, 'V') + LD.ownText(m, 'M'), ''); }));
  run('yes').regions.forEach(r => r.members.filter(m => m.type === 'int').forEach(m => assert.equal(m.own, undefined)));
});

test('EXTOWN: every fixture: the own value is the factor with the setting off (MassDOT Case I included)', () => {
  let n = 0;
  fs.readdirSync(path.join(ROOT, 'tests/projects/sbd2-loads')).filter(f => f.endsWith('.json')).forEach(f => { const k = f.replace('.json', ''), a = run('no', k), b = run('yes', k); if (!a.regions || !b.regions) return;
    b.regions.forEach((r, i) => r.members.forEach((m, j) => { const o = a.regions[i].members[j];
      near(m.own && m.own.M ? m.own.M.g : m.gM, o.gM); near(m.own && m.own.V ? m.own.V.g : m.gV, o.gV); if (m.own) n++; })); });
  assert.ok(n > 0);
});
