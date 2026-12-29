// Steel Bridge Design (apps/steel-bridge), SBPOS (engineer 2026-12-29: "use the girder line and remove both fields"): the Girder types card has no
// Position and no Design line input; exterior / interior comes from the girder line. Made-up bridge: the built-in example (5 girders), one type
// stored "interior" on every line.
//   1. Girders & plates tab: neither field, the table Type / Lines only, the note says which lines are exterior and where that is used.
//   2. Constructibility tab: on G2 a note says the overhang brackets are checked on G1 and G5; choosing G1 above the tab shows the bracket inputs and,
//      calculated, OH1–OH5 (0.583 worst, the engine test's hand check); the report states the same.
//   3. The saved project keeps position and line as they were (§5). 0 console errors.
//   node tests/smoke/steel-bridge-line-position.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL, SBD_DEFAULT } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.girders = [P.girders[0]];
Object.assign(P.girders[0], { label: 'Typical', position: 'interior', line: 1, lines: [0, 1, 2, 3, 4] }); P.xs.skews = P.xs.skews.map(() => 28); P.framing = { ...(P.framing || {}), arrange: 'staggered' };
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1300,
  ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P), 'sbd2.ui': JSON.stringify({ itab: 'gird', otab: 'cn', g: 0 }) } });
try {
  await p.waitForSelector('#bAddType', { timeout: 15000 });
  const card = await p.evaluate(() => { const box = document.getElementById('inputs') || document.body, c = document.getElementById('bAddType').parentElement.parentElement, u = document.querySelector('[data-sbtypes="lines"]').closest('.fRow').parentElement;
    return { t: c.innerText + '\n' + u.innerText, pos: !!box.querySelector('[id$=".position"], [data-path$=".position"]'), dl: !!document.getElementById('i_dline'), th: [...c.querySelectorAll('thead th')].map(q => q.textContent.trim()) }; });
  assert.equal(card.pos, false, 'no Position input'); assert.equal(card.dl, false, 'no Design line input'); assert.deepEqual(card.th, ['Type', 'Lines']);
  assert.match(card.t, /G1 and G5 are exterior, the other lines interior/); assert.match(card.t, /6\.10\.3\.4/); assert.ok(!/design line/i.test(card.t), card.t);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'card.png') });
  // 2. the bar above the tab: the lines without "(design line)"
  assert.deepEqual(await p.$$eval('#o_ln option', q => q.map(o => o.textContent.trim())), ['G1', 'G2', 'G3', 'G4', 'G5']); assert.equal(await p.$eval('#o_ln', e => e.value), '1', 'opens on the stored line, as before');
  assert.match(await p.textContent('#cn-ohext'), /checked on the exterior girders only, G1 and G5\. G2 is interior/); assert.equal(await p.$('#cn_oh_hb'), null, 'no bracket inputs on an interior line');
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'cnG2.png') });
  await p.selectOption('#o_ln', '0'); await p.waitForSelector('#cn_oh_hb'); assert.equal(await p.$('#cn-ohext'), null);
  if (await p.$('#cn_calc:not([hidden])')) { const vis = await p.$eval('#cn_calc', e => !e.closest('[hidden]')); if (vis) await p.click('#cn_calc'); }
  await p.waitForSelector('tr[data-ohsel]'); const rows = await p.$$eval('tr[data-ohsel]', q => q.map(r => [...r.cells].map(c => c.textContent.trim())));
  assert.equal(rows.length, 3); assert.ok(rows.some(r => r[3] === 'OH1' && /^0\.583/.test(r[4])), JSON.stringify(rows));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'cnG1.png'), fullPage: true });
  // 3. the stored values
  const Q = await p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current'))); assert.equal(Q.girders[0].position, 'interior'); assert.equal(Q.girders[0].line, 1); assert.deepEqual(Q.girders[0].lines, [0, 1, 2, 3, 4]);
  assert.deepEqual(errs, []); console.log('steel-bridge-line-position: OK');
} finally { await b.close(); }
