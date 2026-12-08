// apps/garage-asset/index.html: the condition-rating scale against its published source (overnight pending-log run 2026-12-08, GAVER).
// The tool computes no capacity or load; its only rule with engineering meaning is the condition scale: each member's latest NBI
// rating (0-9), its name, and the colour band it is counted and shown in (Good / Fair / Poor / Serious or worse).
// Sources (cited, not copied):
//   - FHWA, "Recording and Coding Guide for the Structure Inventory and Appraisal of the Nation's Bridges", FHWA-PD-96-001 (1995),
//     Items 58-60 condition ratings: the 0-9 scale and its names (9 Excellent ... 0 Failed);
//     https://www.fhwa.dot.gov/bridge/mtguide.pdf
//   - 23 CFR 490.409 (National Performance Management Measures, bridge condition): lowest of Items 58-62 >= 7 Good, 5-6 Fair,
//     <= 4 Poor; https://www.ecfr.gov/current/title-23/chapter-I/subchapter-E/part-490/subpart-D/section-490.409
// The tool's bands: 7-9 good, 5-6 fair, 4 poor, 0-3 "serious or worse". Its poor + serious together are the CFR's Poor (<= 4), as the
// "Needs attention (NBI <= 4)" list shows; the split at 3 only sets a darker colour for ratings 3 and below.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'apps/garage-asset/index.html'), 'utf8');
const grab = re => { const m = re.exec(html); assert.ok(m, 'not found: ' + re); return m[0]; };
const ctx = {}; vm.createContext(ctx);
vm.runInContext([grab(/const NBI=\{[\s\S]*?\};/), grab(/const cat=r=>[^\n]*;/), grab(/const CAT_LABEL=\{[^\n]*\};/)].join('\n').replace(/^const /gm, 'var '), ctx);

test('NBI scale names: FHWA Coding Guide Items 58-60 (9 Excellent ... 0 Failed)', () => {
  const names = ['Failed', 'Imminent failure', 'Critical', 'Serious', 'Poor', 'Fair', 'Satisfactory', 'Good', 'Very good', 'Excellent'];
  for (let r = 0; r <= 9; r++) assert.equal(ctx.NBI[r][0].toLowerCase(), names[r].toLowerCase(), 'rating ' + r);
  assert.equal(Object.keys(ctx.NBI).length, 10);
});

test('condition bands: 23 CFR 490.409 Good >= 7, Fair 5-6, Poor <= 4 (tool: poor 4, serious or worse 0-3)', () => {
  const cfr = r => r >= 7 ? 'good' : r >= 5 ? 'fair' : 'poor';
  for (let r = 0; r <= 9; r++) {
    const c = ctx.cat(r);
    assert.equal(c === 'serious' ? 'poor' : c, cfr(r), 'rating ' + r);
  }
  assert.equal(ctx.cat(null), 'none');
  assert.equal(ctx.CAT_LABEL.good, 'Good (7–9)'); assert.equal(ctx.CAT_LABEL.fair, 'Fair (5–6)');
  assert.equal(ctx.CAT_LABEL.poor, 'Poor (4)'); assert.equal(ctx.CAT_LABEL.serious, 'Serious or worse (0–3)');
  assert.match(html, /Needs attention \(NBI ≤ 4\)/);
});
