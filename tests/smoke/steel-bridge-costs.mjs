#!/usr/bin/env node
// Browser smoke test of the Steel Bridge Costs input tab and Cost estimate output tab (SBEST, 2026-12-09; apps/steel-bridge/ui/costs.js,
// engine/estimate.js, report/builders.js allCost), headless Chromium:
//   1. the Costs input tab shows the price list (SBPRICE 2026-12-09: base price, grade and component multipliers, lump prices, studs, bolts
//      and bearings each); the Auto design tab has no price inputs (a link to the Costs tab), and Settings has no Costs card;
//   2. prices entered on the Costs tab are saved in P.autodesign.price (the list Auto design reads);
//   3. the Cost estimate tab builds the every-girder estimate: the girders, the other items, the totals and the summary (total weight, total
//      cost, average unit cost), 0 console errors, 0 KaTeX errors, no NaN / undefined;
//   4. a project saved with the old price list (P.autodesign.cost): listed on the Costs tab, "Clear the old prices" removes it.
//   node tests/smoke/steel-bridge-costs.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now();
const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const { b, p, errs, blocked } = await openPage(FILE, { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#inTabs [data-itab="cost"]');
  await p.click('#inTabs [data-itab="ad"]'); await p.waitForTimeout(200);
  const ad = await p.evaluate(() => ({ inp: document.querySelectorAll('#inPanes [data-pane="ad"] [data-ad^="cost."], #inPanes [data-pane="ad"] [data-ad^="price."]').length, link: !!document.querySelector('#inPanes [data-pane="ad"] [data-itgo="cost"]') }));
  assert.equal(ad.inp, 0, 'no price inputs left on the Auto design tab'); assert.ok(ad.link, 'the Auto design tab links to the Costs tab');
  assert.equal(await p.evaluate(() => window.SBDSettings.ENTRIES.filter(e => /^autodesign\.(cost|price)\./.test(e.k)).length), 0, 'no Costs card in Settings');
  await p.click('#inTabs [data-itab="cost"]'); await p.waitForTimeout(200);
  const ids = await p.evaluate(() => [...document.querySelectorAll('#inPanes [data-pane="cost"] [data-ad]')].map(e => e.dataset.ad));
  assert.deepEqual(ids, ['price.base', 'price.m_stf', 'price.m_xf', 'price.m_36', 'price.m_50', 'price.m_50W', 'price.m_HPS50W', 'price.m_HPS70W', 'price.m_70', 'price.trans', 'price.splice', 'price.e_stud', 'price.e_bolt', 'price.e_brg'], 'the Costs tab inputs');
  assert.equal(await p.inputValue('#ct_base'), '6'); assert.equal(await p.inputValue('#ct_m_HPS70W'), '1.1'); assert.equal(await p.inputValue('#ct_m_stf'), '2.5');
  assert.equal(await p.evaluate(() => !!document.querySelector('#ct_clearOld')), false, 'no old prices: no Clear button');
  const set = async (k, v) => { await p.fill(`#inPanes [data-pane="cost"] [data-ad="${k}"]`, v); await p.press(`#inPanes [data-pane="cost"] [data-ad="${k}"]`, 'Tab'); await p.waitForTimeout(150); };
  await set('price.m_stf', '3'); await set('price.e_stud', '12'); await set('price.e_bolt', '9'); await set('price.e_brg', '2500');
  const saved = await p.evaluate(() => { const k = Object.keys(localStorage).filter(x => /^sbd2\./.test(x)); return k.map(x => localStorage.getItem(x)).join(' '); });
  assert.ok(/"m_stf":\s*"3"/.test(saved) && /"e_brg":\s*"2500"/.test(saved), 'the prices are saved with the project');
  // the Cost estimate tab
  await p.click('#tabBar [data-otab="cost"]');
  await p.waitForSelector('#out .rp-doc', { timeout: 120000 });
  const s = await p.evaluate(() => ({ kErr: document.querySelectorAll('#out .katex-error').length, bad: document.querySelectorAll('#out .rp-bad').length, text: document.querySelector('#out .rp-doc').textContent }));
  assert.equal(s.kErr, 0, 'katex errors'); assert.ok(!/NaN|undefined|\[object/.test(s.text), 'NaN / undefined in the estimate');
  for (const re of [/Summary: total weight, total cost, average unit cost/, /Average unit cost/, /Total steel weight/, /Total, girders/, /Intermediate transverse stiffeners/, /Connection plates/, /Bearing stiffeners/, /Field splice bolts/, /Shear studs/, /Bearing assemblies \(pad \/ sole plate\)/, /Cross-frames/, /Total, other items/, /Total, estimate/, /Other steel and counted items/])
    assert.match(s.text, re);
  assert.ok(!/Field splice plates/.test(s.text), 'the splice plates are not priced by weight');
  assert.match(s.text, /18\.00 per lb/, 'stiffeners at 6.00 × 3 (entered m_stf)');
  // 4. the old price list
  const P = await p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current'))); P.autodesign = { ...(P.autodesign || {}), cost: { steel: '3.5', stiff: '150', t_stf: '4.5' } };
  await p.evaluate(v => { localStorage.setItem('sbd2.project.current', v); localStorage.setItem('sbd2.ui', JSON.stringify({ itab: 'cost' })); }, JSON.stringify(P));
  await p.reload(); await p.waitForSelector('#ct_clearOld');
  assert.match(await p.evaluate(() => document.querySelector('#inPanes [data-pane="cost"]').textContent), /steel = 3\.5, stiff = 150, t_stf = 4\.5/);
  await p.click('#ct_clearOld'); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => !!document.querySelector('#ct_clearOld')), false, 'cleared');
  const P2 = await p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current')));
  assert.equal(P2.autodesign.cost, undefined, 'old prices removed'); assert.equal(P2.autodesign.price.m_stf, '3', 'the price list kept');
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  console.log(`OK steel-bridge-costs (${((Date.now() - t0) / 1000).toFixed(1)} s)${blocked.length ? ', blocked: ' + blocked.length : ''}`);
} finally { await b.close(); }
