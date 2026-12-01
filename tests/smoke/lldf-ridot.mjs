#!/usr/bin/env node
// LL & DL Distribution (lldf.html): LLR6 (2026-12-01) the RIDOT 60 / 40 dead-load distribution (RIDOT Bridge Design Manual, April 2026,
// 3.3.1) on the page. Headless Chromium, file://: the bridge of tests/engine/lldf-ridot.test.mjs (6 girders at 8 ft, overhangs 3 ft,
// left sidewalk 12 ft x 8 in with a 0.05 klf railing, right 18 x 12 in curb and a 0.50 klf railing, 4 ft x 8 in median, 3 in wearing
// surface at 0.140 kcf = 35 psf): per-girder DC2 and DW equal the Steel Bridge app's (engine/loads.js dead, 'ridot'):
//   DC2 0.4300 / 0.4775 / 0.3575 / 0.3575 / 0.2775 / 0.4750 klf, DW 0.1925 each; the worked steps show each 60 / 40 load and the Report its
//   shares; save / restore keeps the method; the MassDOT method by beam class (LLMD): 0.7800 / 0.6263 / 0.4727 / 0.3958 / 0.5673 / 0.6817 (G4 was 0.4530).
//   node tests/smoke/lldf-ridot.mjs [--file <file>]
import { openPage, resolveFile } from '../lib.mjs';
const SRC = resolveFile((process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : 'lldf.html'), 'lldf.html');
let F = 0, N = 0; const check = (ok, m) => { N++; if (!ok) { F++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };
const { b, p, errs } = await openPage(SRC.file, { vw: 1280, vh: 900 });
try {
  await p.waitForSelector('#lxOutTabs .lx-tab'); await p.waitForTimeout(1000);
  const set = (m) => p.evaluate(m => { state.spacings = [8, 8, 8, 8, 8]; renderSpacingTable(); $('OL').value = 3; $('OR').value = 3;
    const v = { curbL: false, railL: true, railOffL: 0.75, railPlfL: 0.05, swIncL: true, swL: 12, swThkL: 8, curbR: true, curbWR: 18, curbTR: 12, railR: true, railOffR: 1.0, railPlfR: 0.5,
      swIncR: false, medW: 4, medThk: 8, wsThk: 3, uwWS: 0.140, uwConc: 0.150, pedPsf: 0, mdMethod: m };
    for (const [k, x] of Object.entries(v)) { const e = document.getElementById(k); if (!e) continue; if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
    run(); const D = window.MD.distribute(readInputs(), window.lldfLast.R.geo); return { dc2: D.rows.map(r => +r.dc2.toFixed(4)), dw: D.rows.map(r => +r.dw.toFixed(4)) }; }, m);
  const md = await set('massdot');
  // LLMD (2026-12-01, I4): G4 is an interior beam beyond the 1st interior: P/N_b shares (MassDOT 3.5.3.4(2)); was 0.4530 with the pile cap
  check(JSON.stringify(md.dc2) === JSON.stringify([0.78, 0.6263, 0.4727, 0.3958, 0.5673, 0.6817]), 'MassDOT method (by beam class, LLMD) ' + md.dc2);
  const r = await set('ridot');
  check(JSON.stringify(r.dc2) === JSON.stringify([0.43, 0.4775, 0.3575, 0.3575, 0.2775, 0.475]), 'RIDOT 60 / 40 DC2 = the steel app ' + r.dc2);
  check(r.dw.every(v => v === 0.1925), 'DW equally ' + r.dw);
  const t = await p.evaluate(() => document.body.textContent);
  check(/RIDOT 60 \/ 40 — Left sidewalk slab/.test(t) && /RIDOT Bridge Design Manual 3\.3\.1/.test(t), 'worked steps and the method note');
  await p.evaluate(() => [...document.querySelectorAll('#lxOutTabs .lx-tab')].find(x => x.dataset.k === 'report').click()); await p.waitForTimeout(1500);
  check(await p.evaluate(() => /RIDOT 60 \/ 40 shares/.test(document.getElementById('lldfRptView').textContent)), 'Report: RIDOT 60 / 40 shares');
  const snap = await p.evaluate(() => JSON.stringify(serialize(false)));
  await p.evaluate(() => { $('mdMethod').value = 'massdot'; }); await p.evaluate(s => applyState(JSON.parse(s)), snap);
  check(await p.evaluate(() => $('mdMethod').value === 'ridot'), 'save / restore keeps the method');
  check(!errs.length, 'no console errors ' + errs.join(' | '));
} finally { await b.close(); }
console.log(F ? `FAIL: ${F} of ${N}` : `PASS (${N} checks)`); process.exit(F ? 1 : 0);
