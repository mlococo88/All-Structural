#!/usr/bin/env node
// Browser smoke test of the output tab pop-out windows (OPOP, ported from Steel Bridge 2026-12-10), headless Chromium (tests/lib.mjs openPage):
//   1. Every output tab has its arrow (button.otPop, data-otpop) right after it; the main window is otherwise unchanged (tabs still switch).
//   2. The Flexure arrow opens index.html?popout=flex in a new window: results only (body.sbPop: no input panel, check summary column,
//      splitter, header, tab bar or footer; the "Results window" banner), Flexure selected.
//   3. A second window (Section properties) at the same time. Opening and drawing both windows writes nothing to localStorage.
//   4. An input change in the main window (girder concrete f'c) reaches both windows (storage event): the banner time and the
//      Section properties output change. 0 console errors in the three windows.
//   5. Only the tab in the window (no page header, tab bar, footer); another tab opens there with "← Back to <its tab>" (OPOP3, popout-check.mjs ownTab).
//   node tests/smoke/ps-bridge-popout.mjs [--shot <png>]
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { ownTab } from './popout-check.mjs';

const si = process.argv.indexOf('--shot'), SHOT = si > 0 ? process.argv[si + 1] : null;
const t0 = Date.now();
const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
const { b, p, errs } = await openPage(FILE, { vw: 1440, vh: 1000, timeout: 120000 });
const lsAll = pg => pg.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const FC = '[data-path="base.mat.fc"]';
async function pop(tab) {
  const [w] = await Promise.all([p.context().waitForEvent('page'), p.click(`#tabBar [data-otpop="${tab}"]`)]);
  w.on('console', m => { if (m.type() === 'error') errs.push(`[${tab}] ` + m.text().slice(0, 300)); }); w.on('pageerror', e => errs.push(`[${tab}] pageerror: ` + e.message.slice(0, 300)));
  await w.waitForLoadState('load'); await w.waitForSelector('#popBar'); return w;
}
try {
  await p.waitForSelector('#tabBar [data-otab="flex"]');
  // 0: save a project in the main window first (an input change), so the windows have one to follow
  await p.click('#inTabs [data-itab="mat"]'); await p.fill(FC, '8.5'); await p.press(FC, 'Tab'); await p.waitForTimeout(1500);
  // 1
  const n = await p.$$eval('#tabBar [data-otab]', a => a.length), arrows = await p.$$eval('#tabBar [data-otab]', a => a.map(t => t.nextElementSibling && t.nextElementSibling.dataset.otpop === t.dataset.otab));
  assert.ok(n >= 15 && arrows.every(Boolean), 'an arrow after every output tab');
  await p.click('#tabBar [data-otab="sum"]'); assert.equal(await p.$eval('#tabBar [data-otab="sum"]', e => e.getAttribute('aria-selected')), 'true');
  await p.click('#tabBar [data-otab="sec"]');
  await p.waitForTimeout(1500);
  const ls0 = await lsAll(p);
  // 2
  const wf = await pop('flex');
  assert.equal(await wf.evaluate(() => document.body.classList.contains('sbPop')), true);
  for (const id of ['hdr', 'tabBar', 'appFoot', 'inputPanel', 'sbDashCol', 'sbSplit']) { const d = await wf.evaluate(i => { const e = document.getElementById(i); return e ? getComputedStyle(e).display : 'none'; }, id); assert.equal(d, 'none', id + ' hidden'); }
  assert.equal(await wf.$eval('#tabBar [data-otab="flex"]', e => e.getAttribute('aria-selected')), 'true');
  assert.equal(await wf.$$eval('#tabBar .otPop', a => a.filter(e => getComputedStyle(e).display !== 'none').length), 0, 'no arrows in a pop-out');
  assert.match(await wf.$eval('#popBar', e => e.textContent), /Results window \(read only\)/);
  assert.match(await wf.title(), /^Flexure — .* \(results window\)$/);
  await wf.waitForFunction(() => document.querySelector('#out .sec'), null, { timeout: 60000 });
  // 3
  const ws = await pop('sec');
  assert.equal(await ws.$eval('#tabBar [data-otab="sec"]', e => e.getAttribute('aria-selected')), 'true');
  await ws.waitForTimeout(1500);
  const out0 = await ws.$eval('#out', e => e.innerText), bar0 = await ws.$eval('#popBar', e => e.textContent), barF0 = await wf.$eval('#popBar', e => e.textContent);
  assert.equal(await lsAll(p), ls0, 'the windows wrote nothing to localStorage');
  // 4
  await p.waitForTimeout(1100);   // the banner time has a 1 s resolution
  await p.fill(FC, '7'); await p.press(FC, 'Tab');
  await ws.waitForFunction(b0 => document.getElementById('popBar').textContent !== b0, bar0, { timeout: 30000 });
  await ws.waitForFunction(o0 => document.getElementById('out').innerText !== o0, out0, { timeout: 60000 });
  await wf.waitForFunction(b0 => document.getElementById('popBar').textContent !== b0, barF0, { timeout: 30000 });
  assert.equal(await ws.$eval(FC, e => e.value), '7', 'the window follows the input');
  if (SHOT) await wf.screenshot({ path: SHOT });
  // 5: OPOP3 (2026-12-23, "I just want to see that tab"): only the tab in the window; a link to another tab opens there with a way back
  await ownTab(ws, { tab: 'sec', tabs: '#tabBar [data-otab]', keyAttr: 'data-otab', page: '#out', line: '#popBar', back: '#popBack', also: ['#notices'],
    shown: k => document.querySelector(`#tabBar [data-otab="${k}"]`).getAttribute('aria-selected') === 'true' });
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  output pop-outs: ${n} arrows; Flexure and Section properties windows read only (0 storage writes), follow an input change; 0 console errors (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
