// Steel Bridge Design (apps/steel-bridge), SBOHR (engineer 2026-12-29): OH6, the drop of the overhang edge as the exterior girder rotates (Idaho DOT Bridge
// Design Manual, 0.20 in). Made-up bridge: the built-in example's plates on one girder type, the bracket height entered 40 in (short of its 62.75 in).
//   1. the bracket card flags the bracket that bears on the web (REVIEW); 2. calculated: the card with its limit's source, assumptions and one row per brace
//   panel, the span table's OH6 cell; 3. its § link shows the worked step; the governing item is OH6 (N.G.); 4. an interior line: no card. 0 console errors.
//   node tests/smoke/steel-bridge-edge-drop.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL, SBD_DEFAULT } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.girders = [P.girders[0]]; Object.assign(P.girders[0], { label: 'Typical', line: 0, lines: [0, 1, 2, 3, 4] }); P.constr = { ...(P.constr || {}), oh: { ...((P.constr || {}).oh || {}), hb: 40 } };
const open = async g => { const line = JSON.parse(JSON.stringify(P)); line.girders[0].line = g;
  const o = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1300, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(line), 'sbd2.ui': JSON.stringify({ itab: 'gird', otab: 'cn', g: 0 }) } });
  await o.p.waitForSelector('#cn_calc', { timeout: 15000 }); { const c = await o.p.$('#toast button'); if (c && await c.isVisible()) await c.click(); } await o.p.click('#cn_calc'); await o.p.waitForSelector('.cn-list tr'); return o; };
{ const { b, p, errs } = await open(0);
  try {
    assert.match(await p.textContent('#cn-web'), /REVIEW: with hb = 40\.00 in the bracket's lower end bears on the web 22\.75 in above the bottom flange/);
    const t = await p.textContent('#cn-drop'); assert.match(t, /limit 0\.20 in: Idaho Transportation Department Bridge Design Manual, December 2025, Arts\. 6\.10\.3 and 6\.10\.3\.4/); assert.match(t, /Assumptions: unfactored loads/); assert.match(t, /OH6 Overhang edge drop/);
    const n = await p.$$eval('#cn-drop table:nth-of-type(1) tbody tr', a => a.length); assert.ok(n >= 1); assert.ok((await p.$$eval('#cn-drop tr', a => a.length)) > 10, 'a row per brace panel');
    assert.match(await p.textContent('#out'), /Governing: OH6/);
    const a = await p.$('#cn-drop a[href="#st-oh.drop.ok"]'); await a.click(); await p.waitForTimeout(600);
    assert.ok(await p.evaluate(() => { const r = document.getElementById('st-oh.drop.ok').getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.top < innerHeight; }), 'the § link shows its step'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'step.png') });
    assert.deepEqual(errs, []);
  } finally { await b.close(); } }
{ const { b, p, errs } = await open(2); try { assert.equal(await p.$('#cn-drop'), null); assert.match(await p.textContent('#cn-ohext'), /overhang edge drop \(OH6\): checked on the exterior girders only/); assert.deepEqual(errs, []); } finally { await b.close(); } }
console.log('steel-bridge-edge-drop: OK');
