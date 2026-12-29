#!/usr/bin/env node
// Browser smoke test of the Steel Bridge "GIRDER SECTION AND LOADS" sheet (GSEC, 2026-12-01; engine/sheets.js, ui/drawings.js), headless
// Chromium, the built-in project saved (SBD_SEED):
//   1. Drawings tab: once its results are calculated (the tab runs them), the sheet is in the set after the typical section; chosen from
//      the Sheet list, its preview shows the girder (plates, b_eff, the bars) and the tables;
//   2. every load and factor value on the preview equals the Loads & LLDF tab's (SBDUiLoads.calc in the page, the tab's own call) and the
//      LL+IM moments the Analysis tab's steps; the Loads & LLDF tab itself shows the same DC1;
//   3. no console errors. SHOT=<file.png> saves the preview (device scale factor 2).
//   node tests/smoke/steel-bridge-gsec.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const t0 = Date.now();
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1600, vh: 1100, dsf: 2, ls: { ...SBD_SEED } });
try {
  await p.waitForSelector('#tabBar [data-otab="dwg"]');
  await p.click('#tabBar [data-otab="dwg"]');
  await p.waitForFunction(() => /Results: calculated/.test(document.querySelector('#out').innerText), null, { timeout: 180000 });
  await p.selectOption('#dwg_set', 'D'); await p.waitForFunction(() => !!document.querySelector('#dwg_sheet option[value="gsec0"]'), null, { timeout: 60000 });   // SBSET: on the design sheets
  const opts = await p.evaluate(() => [...document.querySelectorAll('#dwg_sheet option')].map(o => [o.value, o.textContent]));
  const i = opts.findIndex(o => o[0] === 'gsec0'); assert.ok(i === 1 && opts[0][0] === 'cover' && /GIRDER SECTION AND LOADS, G1/.test(opts[i][1]), JSON.stringify(opts));
  // SBSET: the two sections, each at its own scale, on two sheets (the pier section on the second); the texts and bars of both
  assert.equal(opts[2][0], 'gsec0p2'); const T = []; let bars = 0;
  for (const id of ['gsec0p2', 'gsec0']) { await p.selectOption('#dwg_sheet', id); await p.waitForTimeout(300);
    const q = await p.evaluate(() => ({ T: [...document.querySelectorAll('.dwg-box svg text')].map(t => t.textContent), bars: document.querySelectorAll('.dwg-box svg circle').length })); T.push(...q.T); bars += q.bars; }
  const r = await p.evaluate(([T, bars]) => {
    const P = JSON.parse(localStorage.getItem('sbd2.project.current'));
    const M = window.SBDModel, PV = M.atLine(P, 0, M.designLine(P, P.girders[0])), L = window.SBDUiLoads.calc(PV, 0), U = window.SharedUnits, j = window.SBDAnalysis.lineOf(PV, PV.girders[0]);
    const want = [...['deck', 'haunch', 'sip', 'dc1', 'dc2', 'dw'].map(k => U.fmt(L.dead[k][j], 4)), ...L.regions.flatMap(rg => [U.fmt(rg.members[j].gM, 4), ...(rg.kind === 'span' ? [U.fmt(rg.members[j].gV, 4)] : [])])];
    const A = window.SBDAnalysis.analyzeGirder(PV, 0), ll = ['an.M.LL.s1', 'an.M.LL.p1'].map(id => `${U.fmt(A.steps.find(q => q.id === id).value, 1)} KIP-FT`);
    return { n: T.length, miss: [...want, ...ll].filter(v => !T.includes(v)), want: want.length + ll.length, dc1: U.fmt(L.dead.dc1[j], 4), j,
      plates: ['TOP FL. 16" x 3/4" (GR. 50W)', 'WEB 60" x 9/16" (GR. 50W)', 'BOT. FL. 18" x 2" (GR. 50W)'].filter(s => !T.includes(s)), beff: T.some(t => /^b_eff = 114\.00"/.test(t)),
      bars, title: T.includes('GIRDER SECTION AND LOADS, G1 (1 OF 2)') && T.includes('GIRDER SECTION AND LOADS, G1 (2 OF 2)') };
  }, [T, bars]);
  assert.ok(r.n > 100 && r.title && r.beff && !r.plates.length && !r.miss.length && r.bars >= 2 * (15 + 14), JSON.stringify(r));
  if (process.env.SHOT) { await p.locator('.dwg-box').screenshot({ path: process.env.SHOT }); console.log(`  saved ${process.env.SHOT}`); }
  // the Loads & LLDF tab shows the same DC1 for the line
  await p.click('#tabBar [data-otab="loads"]'); await p.waitForFunction(() => /dead loads per girder/i.test(document.querySelector('#out').innerText), null, { timeout: 60000 });
  const tab = await p.evaluate(j => [...document.querySelectorAll('#out table.tbl tbody tr')].find(tr => tr.cells[0] && tr.cells[0].textContent.trim() === `G${j + 1}`).cells[5].textContent.trim(), r.j);
  assert.ok(tab.startsWith(r.dc1), `${tab} vs ${r.dc1}`);
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok   steel-bridge-gsec: the girder section sheets of the design set; ${r.want} load, factor and LL+IM values = the tabs' (DC1 ${r.dc1} klf on G${r.j + 1}); plates, b_eff, ${r.bars} bars drawn; 0 console errors (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
