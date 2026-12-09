#!/usr/bin/env node
// Browser smoke test of the Steel Bridge Costs input tab and Cost estimate output tab (SBEST, 2026-12-09; apps/steel-bridge/ui/costs.js,
// engine/estimate.js, report/builders.js allCost), headless Chromium:
//   1. the Costs input tab shows the price list (Auto design's prices and the estimate's own); the Auto design tab has no price inputs
//      left (a link to the Costs tab), and Settings has no Costs card;
//   2. prices entered on the Costs tab are saved in P.autodesign.cost (the same fields Auto design reads);
//   3. the Cost estimate tab builds the every-girder estimate: girder steel, the other items priced by weight and each, the totals,
//      0 console errors, 0 KaTeX errors, no NaN / undefined; an item with no price entered is listed as not priced;
//   node tests/smoke/steel-bridge-costs.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now();
const { b, p, errs, blocked } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#inTabs [data-itab="cost"]');
  await p.click('#inTabs [data-itab="ad"]'); await p.waitForTimeout(200);
  const ad = await p.evaluate(() => ({ inp: document.querySelectorAll('#inPanes [data-pane="ad"] [data-ad^="cost."]').length, link: !!document.querySelector('#inPanes [data-pane="ad"] [data-itgo="cost"]') }));
  assert.equal(ad.inp, 0, 'no price inputs left on the Auto design tab'); assert.ok(ad.link, 'the Auto design tab links to the Costs tab');
  assert.equal(await p.evaluate(() => window.SBDSettings.ENTRIES.filter(e => /^autodesign\.cost\./.test(e.k)).length), 0, 'no Costs card in Settings');
  await p.click('#inTabs [data-itab="cost"]'); await p.waitForTimeout(200);
  const ids = await p.evaluate(() => [...document.querySelectorAll('#inPanes [data-pane="cost"] [data-ad]')].map(e => e.dataset.ad));
  for (const k of ['cost.steel', 'cost.trans', 'cost.splice', 'cost.stiff', 'cost.p_50W', 'cost.p_HPS70W', 'cost.t_stf', 'cost.t_brg', 'cost.t_spl', 'cost.t_xf', 'cost.e_stud', 'cost.e_bolt', 'cost.e_frame', 'cost.e_brg'])
    assert.ok(ids.includes(k), 'Costs tab input ' + k);
  const set = async (k, v) => { await p.fill(`#inPanes [data-pane="cost"] [data-ad="${k}"]`, v); await p.press(`#inPanes [data-pane="cost"] [data-ad="${k}"]`, 'Tab'); await p.waitForTimeout(150); };
  await set('cost.t_stf', '4.5'); await set('cost.e_stud', '12'); await set('cost.e_bolt', '9'); await set('cost.e_brg', '2500');
  const saved = await p.evaluate(() => { const k = Object.keys(localStorage).filter(x => /^sbd2\./.test(x)); return k.map(x => localStorage.getItem(x)).join(' '); });
  assert.ok(/"t_stf":\s*"4\.5"/.test(saved) && /"e_brg":\s*"2500"/.test(saved), 'the prices are saved with the project');
  // the Cost estimate tab
  await p.click('#tabBar [data-otab="cost"]');
  await p.waitForSelector('#out .rp-doc', { timeout: 120000 });
  const s = await p.evaluate(() => ({ kErr: document.querySelectorAll('#out .katex-error').length, bad: document.querySelectorAll('#out .rp-bad').length, text: document.querySelector('#out .rp-doc').textContent }));
  assert.equal(s.kErr, 0, 'katex errors'); assert.ok(!/NaN|undefined|\[object/.test(s.text), 'NaN / undefined in the estimate');
  for (const re of [/Total, girder steel/, /Transverse stiffeners and connection plates/, /Bearing stiffeners/, /Field splice plates/, /Field splice bolts/, /Shear studs/, /Bearings/, /Total, other items/, /Total, estimate/, /not priced/, /Other steel and counted items/])
    assert.match(s.text, re);
  assert.match(s.text, /4\.50 per lb/, 'the stiffeners at the price per item type');
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  console.log(`OK steel-bridge-costs (${((Date.now() - t0) / 1000).toFixed(1)} s)${blocked.length ? ', blocked: ' + blocked.length : ''}`);
} finally { await b.close(); }
