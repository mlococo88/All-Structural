#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), IOUT (2026-12-08): the input tabs carry no worked steps (the steps are on the output tabs; the
// inputs show a result and a link). Headless Chromium, file://.
//   1. no worked step (li#st-*) on any input tab;
//   2. the Owner tab's load modifier η line links to its worked step ld.eta on the Loads & LLDF output tab, and the link opens it;
//   3. 0 console errors.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#inTabs [data-itab]', { timeout: 90000 });
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#inTabs [data-itab]')].map(e => e.dataset.itab));
  for (const t of tabs) { await p.click(`#inTabs [data-itab="${t}"]`); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.querySelectorAll('#inputPanel li[id^="st-"]').length), 0, `no worked step on input tab ${t}`); }
  ok(`no worked step on the ${tabs.length} input tabs`);
  await p.click('#inTabs [data-itab="own"]'); await p.waitForTimeout(300);
  const a = p.locator('#inputPanel a.wk[href="#st-ld.eta"]'); assert.equal(await a.count(), 1, 'η link');
  await a.click(); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const li = document.getElementById('st-ld.eta'), sel = document.querySelector('#tabBar [aria-selected="true"]');
    return { li: !!li && !!li.closest('#out'), tab: sel && sel.dataset.otab, shown: !!li && li.getBoundingClientRect().height > 0 }; });
  assert.deepEqual(r, { li: true, tab: 'lds', shown: true });
  ok('Owner tab: η links to its worked step ld.eta (Loads & LLDF tab), and the link opens it');
  assert.equal(errs.length, 0, errs.join('\n')); ok('0 console errors');
  console.log(`ps-bridge-iout: ${n} checks ok (0 console errors)`);
} finally { await b.close(); }
