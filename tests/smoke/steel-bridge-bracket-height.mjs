// Steel Bridge Design (apps/steel-bridge), SBHB (engineer 2026-12-29: "Yes, limit the bracket height and add the note"): the overhang bracket's height h_b on
// the Constructibility tab. Made-up bridge: the built-in example's plates with a 21 in web, h_b left at its 54 in default.
//   1. the bracket card says which height is used and why; the input keeps the entered 54;
//   2. calculated: the worked step of h_b, F_ℓ with it, the sketch dimensioned with it;
//   3. a height that fits (20 in): a plain note, no limit, no step; the saved project holds the entered value (§5). 0 console errors.
//   node tests/smoke/steel-bridge-bracket-height.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL, SBD_DEFAULT } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.girders = [P.girders[0]]; Object.assign(P.girders[0], { label: 'Typical', line: 0, lines: [0, 1, 2, 3, 4] });
P.girders[0].segments.forEach(s => { s.D = 21; }); const lim = Math.min(...P.girders[0].segments.map(s => +P.deck.haunch + +s.topT + 21)), L = lim.toFixed(2);
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1300,
  ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P), 'sbd2.ui': JSON.stringify({ itab: 'gird', otab: 'cn', g: 0 }) } });
const calc = async () => { if (await p.$('#cn_calc') && await p.$eval('#cn_calc', e => !e.closest('[hidden]'))) await p.click('#cn_calc'); await p.waitForSelector('tr[data-ohsel]'); };
try {
  await p.waitForSelector('#cn_oh_hb', { timeout: 15000 }); await calc();
  let t = await p.$eval('#cn-hb', e => [e.className, e.textContent]); assert.equal(t[0], 'alert'); assert.ok(t[1].includes(`${L} in is used, not the 54.00 in entered`), t[1]); assert.match(t[1], /C6\.10\.3\.4\.1/);
  assert.equal(await p.$eval('#cn_oh_hb', e => e.value), '54', 'the input is kept');
  await p.click('tr[data-ohsel]'); await p.waitForSelector('[id="st-oh.hb"]', { state: 'attached' });
  const s = await p.evaluate(() => ['oh.hb', 'oh.Fl'].map(i => document.getElementById('st-' + i).textContent)); assert.ok(s[0].includes(L), s[0]); assert.ok(s[1].includes(L), s[1]);
  assert.ok((await p.textContent('#outputs, body')).includes(`= ${lim.toFixed(1)} in`), 'sketch dimension');
  if (SHOTS) { await p.$eval('#cn-hb', e => e.scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(SHOTS, 'note.png') }); await p.$eval('#dt-oh, [id^="dt-oh"]', e => e.scrollIntoView({ block: 'center' })).catch(() => {}); await p.screenshot({ path: path.join(SHOTS, 'sketch.png') }); }
  await p.fill('#cn_oh_hb', '20'); await p.dispatchEvent('#cn_oh_hb', 'change'); await p.waitForFunction(() => { const e = document.getElementById('cn-hb'); return e && e.className === 'note'; }); await calc();
  t = await p.textContent('#cn-hb'); assert.match(t, /20\.00 in as entered/); await p.click('tr[data-ohsel]'); assert.equal(await p.$('[id="st-oh.hb"]'), null, 'no limit step');
  await p.waitForFunction(() => +JSON.parse(localStorage.getItem('sbd2.project.current')).constr.oh.hb === 20);
  assert.deepEqual(errs, []); console.log('steel-bridge-bracket-height: OK');
} finally { await b.close(); }
