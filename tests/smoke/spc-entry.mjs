#!/usr/bin/env node
// Section Property Calculator, review of 2026-12-29 (SPRV), headless Chromium: typed fractions in every kind of number field (size list, Part
// properties, dimension on the drawing, polygon vertex, modulus ratio), an unfinished fraction is not applied, the decimal shown once the field is left;
// overlapping holes named and a crossing polygon refused on screen; entered loads bring their sections into the Report; no "0.0000000000", no "a - -b".
// node tests/smoke/spc-entry.mjs
import path from 'path';
import { REPO, openPage } from '../lib.mjs';
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) failed++; };
const { b, p, errs } = await openPage(path.join(REPO, 'Section Property Calculator.html'), { vw: 1440, vh: 1000 }); await p.waitForTimeout(700);
const load = parts => p.evaluate(ps => loadModel({ _schema: SCHEMA, version: SCHEMA_VER, parts: ps.map((q, i) => ({ id: 'p' + i, lbl: 'P' + i, x: 0, y: 0, rot: 0, mir: false, n: 1, hole: false, useTab: false, ...q })) }, 'x'), parts).then(() => p.waitForTimeout(250));
const until = f => p.waitForFunction(f, null, { timeout: 5000 }).then(() => true, () => false);
const type = async (loc, t) => { await loc.click(); await p.keyboard.press('Control+a'); await p.keyboard.type(t); };

await load([{ type: 'plate', p: { b: 10, t: 1 } }]);
const t = p.locator('.inlDims input').nth(1); await type(t, '3/4');
ok(await until(() => M.parts[0].p.t === 0.75), 'size list: 3/4 is 0.75 (a browser number field read 34)'); ok(await t.inputValue() === '3/4', 'the field keeps what is typed');
await p.keyboard.press('Tab'); ok(await t.inputValue() === '0.75', 'and shows 0.75 once it is left');
await type(t, '1-'); await p.waitForTimeout(250); ok(await p.evaluate(() => M.parts[0].p.t) === 1 && await t.evaluate(e => e.classList.contains('bad')), 'an unfinished entry is marked and not applied'); await type(t, '1 1/2'); ok(await until(() => M.parts[0].p.t === 1.5), '1 1/2 is 1.5'); await p.keyboard.press('Tab');
await p.evaluate(() => { selectPart('p0'); showInTab('part'); }); await p.waitForTimeout(250);
await type(p.locator('[data-fkey="pp_n"]'), '1/8'); ok(await until(() => M.parts[0].n === 0.125), 'modulus ratio: 1/8 is 0.125');
await p.evaluate(() => openDimEditor('p0', 'b', [200, 200])); await p.waitForTimeout(100); await type(p.locator('#dimEd input'), '7 5/8'); await p.keyboard.press('Enter'); ok(await until(() => M.parts[0].p.b === 7.625), 'dimension on the drawing: 7 5/8 is 7.625');
await load([{ type: 'poly', p: { pts: [[0, 0], [4, 0], [4, 4], [0, 4]] } }]); await p.evaluate(() => { selectPart('p0'); showInTab('part'); }); await p.waitForTimeout(250);
await type(p.locator('[data-fkey="vx1x"]'), '5 1/2'); await p.keyboard.press('Tab'); ok(await until(() => Math.abs(R.bbox[2] - 5.5) < 1e-9), 'polygon vertex: 5 1/2 is 5.5');

await load([{ type: 'plate', p: { b: 10, t: 10 } }, { type: 'round', p: { d: 2 }, hole: true }, { type: 'round', p: { d: 2 }, x: 1, hole: true }]); await p.evaluate(() => setOutTab('sec')); await p.waitForTimeout(250);
ok(/Holes P1 and P2 overlap/.test(await p.textContent('#outputPanel')), 'overlapping holes are named on the Section tab');
await load([{ type: 'poly', p: { pts: [[0, 0], [4, 4], [4, 0], [0, 6]] } }]); ok(/edges cross each other/.test(await p.textContent('#outputPanel')) && !await p.evaluate(() => R.ok), 'a crossing polygon: the message, no results');

await load([{ type: 'plate', p: { b: 12, t: 1 }, y: 6.5 }, { type: 'plate', p: { b: 0.5, t: 12 } }]);
ok(await p.evaluate(() => { const s = spxSel(); return !s.q && !s.stress; }), 'Report without loads: no shear flow and stress sections');
await p.evaluate(() => { setSF('Vy', 80); setStress('Mx', 1200); setOutTab('rpt'); }); await p.waitForTimeout(900);
const T = await p.evaluate(() => document.getElementById('outputPanel').innerText);
ok(/stresses/i.test(T) && await p.evaluate(() => spxSel().q && spxSel().stress), 'Report with loads: both sections'); await p.evaluate(() => { spxSet('stress', false); }); ok(!await p.evaluate(() => spxSel().stress), 'an unticked box stays off');
ok(!/0\.0000000/.test(T), 'Report: a zero is shown as 0.000'); ok(!/[-−] ?[-−]\d/.test(T), 'Report: a negative number is in brackets in a substitution');
ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close(); console.log(failed ? `\n${failed} FAILED` : '\nALL PASS'); process.exit(failed ? 1 : 0);
