#!/usr/bin/env node
// Prestressed Bridge Design (apps/ps-bridge/index.html), DPAIR (2026-12-10, §4; engine/lldef.js): with a mountable sidewalk the Camber &
// deflection tab shows the two lane cases of the live-load deflection, each against its own limit. Headless Chromium, file://; the made-up
// bridge of tests/engine/psbridge-dpair.test.mjs (RIDOT, 10 girders, 6.5 ft × 8 in sidewalks, 75 psf), interior G5:
//   1. the table #cb-pair: two rows, case 1 at L/800 (governs), case 2 at L/1000; its D/C values = the engine's; the rule note;
//   2. the worked steps cb.dLL.p1.*, p2.*, gov on the tab with no KaTeX error; the Report's Camber section has the table; 0 console errors.
//   node tests/smoke/ps-bridge-dpair.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, timeout: 120000 });
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const M = PSBModel, P = M.newProject(); P.base.owner = 'RIDOT';
    P.xs.nb = 10; P.xs.bays = Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5;
    P.xs.dl.barL = { bw: 1.5, w: 0.3 }; P.xs.dl.barR = { bw: 1.5, w: 0.3 }; P.xs.dl.swL = { w: 6.5, t: 8 }; P.xs.dl.swR = { w: 6.5, t: 8 }; P.xs.dl.ped = 75; P.xs.dl.method = 'ridot';
    P.spans.lengths = [56]; PSBBridge.fill(P); P.design = { g: 5, s: 1 }; localStorage.setItem('psb2.project.current', M.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="camb"]').click()); await p.waitForSelector('#cb-pair', { timeout: 300000 }); await p.waitForTimeout(500);
  const T = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#cb-pair tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ')), note: (document.getElementById('cbPairNote') || {}).innerText || '',
    steps: ['p1.g', 'p1.d', 'p1.lim', 'p1.dc', 'p2.g', 'p2.d', 'p2.lim', 'p2.dc', 'gov'].filter(s => document.getElementById('st-cb.dLL.' + s)).length, kerr: document.querySelectorAll('#out .katex-error').length }));
  const E = await p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, c = PSBBridge.cells(P).find(z => z.g === 5), R = PSBHoldDown.compute(PSBDesign.cellInputs(P, c.k, 5)); return R.lldef.pair.map(q => q.dc.toFixed(3)); });
  assert.equal(T.rows.length, 2, T.rows.join(' | '));
  assert.match(T.rows[0], /Case 1.*\(governs\).*L\/800/); assert.match(T.rows[1], /Case 2.*L\/1000/);
  assert.ok(T.rows[0].includes(E[0]) && T.rows[1].includes(E[1]), JSON.stringify([T.rows, E]));
  assert.match(T.note, /trucks on the sidewalk are not checked at the limit with pedestrians/);
  ok(`Camber tab: the two lane cases, case 1 L/800 governs (D/C ${E[0]}), case 2 L/1000 (D/C ${E[1]}); the rule note`);
  assert.equal(T.steps, 9, `${T.steps} of 9 steps`); assert.equal(T.kerr, 0);
  ok('the worked steps cb.dLL.p1.*, p2.*, gov on the tab, no KaTeX error');
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="rpt"]').click()); await p.waitForTimeout(3000);
  const rp = await p.evaluate(() => document.querySelectorAll('#out #cb-pair, #out [id$="cb-pair"]').length + (document.getElementById('out').textContent.includes('the two lane cases (mountable sidewalk)') ? 1 : 0));
  assert.ok(rp >= 1, 'the Report shows the table');
  assert.equal(errs.length, 0, errs.join('\n'));
  ok('the Report shows the two lane cases; 0 console errors');
  console.log(`ps-bridge-dpair: ${n} checks ok (0 console errors)`);
} finally { await b.close(); }
