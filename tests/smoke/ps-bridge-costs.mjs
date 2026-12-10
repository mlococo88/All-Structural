#!/usr/bin/env node
// Prestressed Bridge Design (apps/ps-bridge/index.html), SBEST / SBCOST (2026-12-10): the Costs input tab (P.autodesign.cost, Auto design's
// price list, the same key) and the Cost estimate output tab and Report section (engine/costest.js). Headless Chromium, file://, a new project:
//   1. the Costs tab: the eight prices with the defaults as placeholders; an entered strand price saved in P.autodesign.cost.strand;
//   2. the Cost estimate tab: the summary (total, average $/ft) = PSBCostEst.estimate; the line items; worked steps with no KaTeX error;
//      the price shown;
//   3. the Report has the Cost estimate section after the Bill of materials; 0 console errors.
//   node tests/smoke/ps-bridge-costs.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, timeout: 120000 });
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const M = PSBModel; localStorage.setItem('psb2.project.current', M.exportJSON(M.newProject())); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(500);
  const itab = async t => { await p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t); await p.waitForTimeout(300); };
  const otab = async t => { await p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t); await p.waitForTimeout(300); };
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('psb2.project.current') || 'null'));

  // 1. the Costs tab
  await itab('costs');
  const ph = await p.evaluate(() => [...document.querySelectorAll('#card-costs input[data-ad^="cost."]')].map(i => [i.dataset.ad, i.placeholder]));
  assert.deepEqual(ph, [['cost.conc', '900'], ['cost.concRef', '5'], ['cost.concKsi', '25'], ['cost.strand', '1'], ['cost.drape', '150'], ['cost.hd', '500'], ['cost.deb', '3'], ['cost.girder', '8000']]);
  await p.evaluate(() => { const e = document.getElementById('cs_cost_strand'); e.value = '2'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(500);
  assert.equal((await saved()).autodesign.cost.strand, 2);
  ok('Costs tab: the eight prices, defaults as placeholders; the strand price saved in P.autodesign.cost');
  // PSCOST-O: the other items' prices, their own card and keys
  const ph2 = await p.evaluate(() => [...document.querySelectorAll('#card-costs-other input[data-ad^="cost."]')].map(i => [i.dataset.ad, i.placeholder]));
  assert.deepEqual(ph2, [['cost.deckCY', '1800'], ['cost.barCY', '2000'], ['cost.rail', '150'], ['cost.dia', '2500']]);
  await p.evaluate(() => { const e = document.getElementById('cs_cost_deckCY'); e.value = '1500'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(500);
  assert.equal((await saved()).autodesign.cost.deckCY, 1500);
  ok('Costs tab: the other items\' four prices (typical defaults as placeholders); the deck price saved in P.autodesign.cost');

  // 2. the Cost estimate tab
  await otab('cost'); await p.waitForSelector('#ce-sum', { timeout: 300000 });
  const T = await p.evaluate(() => ({ sum: document.getElementById('ce-sum').innerText, rows: document.querySelectorAll('#ce-tbl tbody tr').length, steps: document.querySelectorAll('#ce-steps li[id^="st-ce."]').length,
    kerr: document.querySelectorAll('#out .katex-error').length, prices: document.getElementById('ce-prices').innerText }));
  const E = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')), A = window.PSBBridge.results(P, i => window.PSBHoldDown.compute(JSON.parse(JSON.stringify(i)))), E = window.PSBCostEst.estimate(P, A);
    return { total: E.tot.total, avg: E.avg, n: E.tot.n, types: E.types.length }; });
  const usd = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  assert.ok(T.sum.includes('$' + usd(E.total, 0)), T.sum); assert.ok(T.sum.includes('$' + usd(E.avg, 2) + '/ft'), T.sum);
  assert.equal(T.rows, E.types + 1); assert.ok(T.steps >= 14, `${T.steps} steps`); assert.equal(T.kerr, 0); assert.match(T.prices, /Strand, \$\/ft \(every strand\)\s+2\.00 \$\/ft/);
  ok(`Cost estimate tab: summary $${usd(E.total, 0)} (${E.n} girders), line items, ${T.steps} worked steps, the entered price shown`);
  const O = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('psb2.project.current')), A = window.PSBBridge.results(P, i => window.PSBHoldDown.compute(JSON.parse(JSON.stringify(i)))), E = window.PSBCostEst.estimate(P, A);
    return { grand: E.grand, other: E.other.total, items: E.other.items.map(q => q.k), deckP: E.other.pr.deckCY, rows: document.querySelectorAll('#ce-other tbody tr').length, txt: document.getElementById('ce-other').innerText }; });
  assert.deepEqual(O.items, ['deck', 'bar']); assert.equal(O.deckP, 1500); assert.equal(O.rows, 3);
  assert.ok(T.sum.includes('$' + usd(O.grand, 0)), T.sum); assert.match(O.txt, /Not priced: bearings \(excluded by the engineer\)/);
  ok(`Cost estimate tab: other items (deck and haunch, barriers) $${usd(O.other, 0)}; total $${usd(O.grand, 0)}`);

  // 3. the Report
  await otab('rpt'); await p.waitForFunction(() => document.querySelector('#rptHost .rp-doc .rp-step'), null, { timeout: 600000 }); await p.waitForTimeout(500);
  const toc = await p.evaluate(() => document.getElementById('rptHost').innerText);
  assert.match(toc, /Bill of materials[\s\S]*Cost estimate/); assert.equal(await p.evaluate(() => document.querySelectorAll('#rptHost .katex-error').length), 0);
  ok('Report: the Cost estimate section after the Bill of materials');
  assert.deepEqual(errs, []);
  console.log(`\n${n} passed`);
} finally { await b.close(); }
