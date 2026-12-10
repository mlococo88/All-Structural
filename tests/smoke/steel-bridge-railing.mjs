#!/usr/bin/env node
// Browser smoke test of "Barrier weight from: Standard railing (MassDOT)" (SBRAIL, 2026-12-09; shared/railings.js, ui/loads.js), headless Chromium:
//   1. Cross-section tab, left deck edge: Standard railing; the first preset (CF-MTL5) at the 3 in HMA minimum (the built-in project's wearing
//      surface is in psf): traffic face 1.771 ft, concrete 0.6633 klf, x̄ 0.773 ft, Note 10 check +3.0 %, sketch, sources and the link.
//   2. CP-MTL3 on safety curb: the metal top rail is required (an error until entered); entered 0.020 klf: its own load.
//   3. The Loads & LLDF tab works the railing (dl.load.barL, its outline and the Note 10 check) and the top rail (dl.load.brailL).
//   4. Wearing surface entered as a 2 in thickness: CF-MTL5 0.6432 klf (617.50 in²); DC2 uses the larger Note 10 0.644 klf (N10MAX). Back to Entered: the typed fields. 0 console errors.
//   node tests/smoke/steel-bridge-railing.mjs [--shot <png>]
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shot'), SHOT = ai > 0 ? process.argv[ai + 1] : null;
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1100, dsf: 2, ls: { ...SBD_SEED } });
const q = s => s.replace(/\./g, '\\.');
const setNum = async (id, v) => { await p.fill('#' + q(id), String(v)); await p.$eval('#' + q(id), e => e.dispatchEvent(new Event('change', { bubbles: true }))); };
const ro = () => p.evaluate(() => [...document.querySelectorAll('#inPanes input[readonly][title]')].filter(e => /standard railing|HMA|Note 10|sidewalk/i.test(e.title)).map(e => e.value));
try {
  await p.click('#inTabs [data-itab="xsec"]');
  await p.selectOption(`#${q('i_xs.edges.L.bMode')}`, 'preset');
  await p.waitForSelector(`#${q('i_xs.edges.L.bPreset')}`);
  const v1 = await ro();
  assert.deepEqual(v1, ['HMA 3.00 in (the 3 in minimum)', '1.771', '0.6633', '0.773', '0.644 klf: +3.0 %', '0.6633 (outline)'], JSON.stringify(v1));
  assert.equal(await p.evaluate(() => document.querySelectorAll('#inPanes svg[aria-label="Barrier cross-section sketch"]').length), 1);
  assert.match(await p.evaluate(() => document.querySelector('#inPanes').textContent), /Dwg\. 12\.5\.1/);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#inPanes a[data-gotab="loads"][title*="dl.load.barL"]').length), 1, 'the link to the work');
  console.log('  ok   CF-MTL5 at the 3 in HMA minimum: face 1.771 ft, 0.6633 klf, x̄ 0.773 ft, Note 10 +3.0 %, DC2 uses the outline 0.6633, sketched, sourced, linked');
  if (SHOT) { const el = p.locator('#inPanes section.sec', { hasText: 'Barrier weight from' }).first(); await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: SHOT }); }

  await p.selectOption(`#${q('i_xs.edges.L.bPreset')}`, 'MD-CP-MTL3-SC');
  await p.waitForSelector(`#${q('i_xs.edges.L.bRailW')}`);
  assert.match(await p.evaluate(() => document.querySelector('#inPanes').textContent), /The metal top rail weight must be entered/);
  await setNum('i_xs.edges.L.bRailW', 0.02);
  await p.waitForFunction(() => [...document.querySelectorAll('#inPanes input[readonly]')].some(e => /^0\.0200 klf at x = 0\.583 ft$/.test(e.value)));
  const v2 = await ro(); assert.equal(v2[1], '1.417'); assert.equal(v2[2], '0.4760');
  console.log('  ok   CP-MTL3 on safety curb: top rail required, then 0.0200 klf at 0.583 ft; face 1.417 ft, concrete 0.4760 klf');

  await p.click('#tabBar [data-otab="loads"]');
  await p.waitForFunction(() => document.getElementById('st-dl.load.barL') && document.getElementById('st-dl.load.brailL'), null, { timeout: 120000 });
  const st = await p.evaluate(() => ['st-dl.load.barL', 'st-dl.load.barL.pre.Ag', 'st-dl.load.barL.pre.chk', 'st-dl.load.brailL'].map(i => (document.getElementById(i) || {}).textContent || '').join(' | '));
  assert.match(st, /0\.4760/); assert.match(st, /457\.00/); assert.match(st, /3\.7/); assert.match(st, /0\.0200/);
  console.log('  ok   Loads & LLDF: dl.load.barL (457.00 in², 0.4760 klf), the Note 10 check (+3.7 %), dl.load.brailL 0.0200 klf');

  await p.click('#inTabs [data-itab="xsec"]');
  await p.selectOption(`#${q('i_xs.edges.L.bPreset')}`, 'MD-CF-MTL5');
  await p.waitForFunction(() => document.querySelectorAll('#inPanes svg[aria-label="Barrier cross-section sketch"]').length === 1);
  await p.evaluate(() => { const M = window.SBDModel, P = JSON.parse(localStorage.getItem(M.KEYS.current)); P.xs.ws = { ...P.xs.ws, mode: 'thk', thk: 2, gam: 0.14 }; localStorage.setItem(M.KEYS.current, JSON.stringify(P)); });
  await p.reload(); await p.click('#inTabs [data-itab="xsec"]'); await p.waitForSelector(`#${q('i_xs.edges.L.bPreset')}`);
  const v3 = await ro(); assert.deepEqual(v3.slice(0, 3), ['HMA 2.00 in (wearing surface thickness)', '1.771', '0.6432'], JSON.stringify(v3));
  assert.match(v3[v3.length - 1], /^0\.6440 \(Note 10\)$/, 'N10MAX: Note 10 governs at 2 in: ' + JSON.stringify(v3));
  console.log('  ok   wearing surface 2 in thick: CF-MTL5 outline 0.6432 klf, DC2 uses Note 10 0.6440 klf (N10MAX)');
  await p.selectOption(`#${q('i_xs.edges.L.bMode')}`, 'entered');
  await p.waitForSelector(`#${q('i_xs.edges.L.bwt')}`);
  console.log('  ok   back to Entered: the typed fields');
  assert.deepEqual(errs, [], 'console errors: ' + errs.join('\n'));
  console.log('steel-bridge-railing: all passed, 0 console errors');
} finally { await b.close(); }
