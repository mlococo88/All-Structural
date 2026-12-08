#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), PSFIL (2026-12-03): the Drawings tab's "Section fills" (ui/fills.js, ui/drawings.js; P.drawings.fill).
// Headless Chromium, file://, the CDN libraries from tests/libs.
//   1. a project saved before (no P.drawings): Color, its text not rewritten by opening the Drawings tab; the typical section preview has
//      the girder (#5e9c76), deck (#8f9aa5) and barrier (#b9935a) fills behind the outlines, each a translucent polygon;
//   2. Hatch: saved as P.drawings.fill 'hatch' (an Undo step), the preview has stipple and no colour fill; kept after a reload;
//      Undo goes back to Color; Color removes the field again (absent = Color);
//   3. Off: no fill in the preview; Download DXF still passes the structure check, with no *-FILL / *-HATCH layer;
//   4. every key written is psb2.*; 0 console errors.
//   SHOTS=<dir> node tests/smoke/ps-bridge-fills.mjs   (screenshots psfil-*.png when SHOTS is set)
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const SHOTS = process.env.SHOTS;
const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
const shot = async nm => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, nm + '.png') }); } };
const dwg = async () => { await p.click('#tabBar [data-otab="dwg"]'); await p.waitForSelector('.dwg-box svg', { timeout: 20000 }); await p.waitForTimeout(300); };
const sec = async () => { await p.selectOption('#dwg_sheet', 'sec'); await p.waitForTimeout(300); };
const fills = () => p.evaluate(() => [...document.querySelectorAll('.dwg-box svg polygon[fill-opacity]')].map(e => [e.getAttribute('fill'), +e.getAttribute('fill-opacity')]).filter(q => q[0] !== 'none'));
const saved = () => p.evaluate(() => localStorage.getItem('psb2.project.current'));
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'Fills'; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]');
  const t0 = await saved();
  await dwg(); await sec();
  let f = await fills(), cols = new Set(f.map(q => q[0]));
  assert.equal(await p.inputValue('#dwg_fill'), 'color');
  ['#5e9c76', '#8f9aa5', '#b9935a'].forEach(c => assert.ok(cols.has(c), c + ' in ' + [...cols]));
  assert.ok(f.filter(q => ['#5e9c76', '#8f9aa5', '#b9935a'].includes(q[0])).every(q => q[1] === 0.5));
  assert.equal(await saved(), t0, 'opening the tab rewrites nothing');
  assert.ok(!JSON.parse(t0).drawings);
  ok(`a project saved before: Color (girder, deck, barrier fills at 50 %; ${f.length} preview polygons), its text unchanged`);
  await shot('psfil-color');
  await p.selectOption('#dwg_fill', 'hatch'); await p.waitForTimeout(600); await sec();
  f = await fills(); cols = new Set(f.map(q => q[0]));
  assert.deepEqual(JSON.parse(await saved()).drawings, { fill: 'hatch' });
  assert.ok(!['#5e9c76', '#8f9aa5', '#b9935a'].some(c => cols.has(c)), 'no colour fill: ' + [...cols]);
  const dots = await p.evaluate(() => document.querySelectorAll('.dwg-box svg circle[fill]:not([fill="none"])').length); assert.ok(dots > 50, 'stipple dots ' + dots);
  await shot('psfil-hatch');
  await p.click('#bUndo'); await p.waitForTimeout(600);
  assert.equal(await p.inputValue('#dwg_fill'), 'color'); assert.ok(!JSON.parse(await saved()).drawings, 'Undo: the field gone');
  await p.selectOption('#dwg_fill', 'hatch'); await p.waitForTimeout(600);
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForSelector('.dwg-box svg', { timeout: 20000 });
  assert.equal(await p.inputValue('#dwg_fill'), 'hatch');
  await p.selectOption('#dwg_fill', 'both'); await p.waitForTimeout(600); assert.deepEqual(JSON.parse(await saved()).drawings, { fill: 'both' });
  await p.selectOption('#dwg_fill', 'color'); await p.waitForTimeout(600); assert.ok(!('drawings' in JSON.parse(await saved())), 'Color: the field removed');
  ok('Hatch: saved as drawings.fill, stipple and no colour, kept after a reload; Undo back to Color; Color removes the field');
  await p.selectOption('#dwg_fill', 'off'); await p.waitForTimeout(600); await sec();
  assert.equal((await fills()).filter(q => ['#5e9c76', '#8f9aa5', '#b9935a'].includes(q[0])).length, 0);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dwg_dxf')]);
  const txt = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(await p.evaluate(t => SharedDxf.validate(t).ok, txt)); assert.ok(!/-(FILL|HATCH)\n/.test(txt));
  ok('Off: no fill in the preview; Download DXF valid, no fill layer');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), keys.join());
  assert.deepEqual(errs, []);
  ok('keys psb2.* only; 0 console errors');
} finally { await b.close(); }
console.log(`ps-bridge-fills: ${n} checks ok (${errs.length} console errors)`);
