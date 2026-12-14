#!/usr/bin/env node
// DWNAV (2026-12-14, engineer: "Next to the +-, I want a sheet navigation button, up and down to move to the next sheet"; apps/steel-bridge/ui/drawings.js),
// headless Chromium (tests/lib.mjs openPage), display only:
//   1. Drawings tab, first sheet: the preview's buttons read +, −, Fit, ▲, ▼; ▲ disabled, ▼ enabled.
//   2. ▼ shows sheet 2 (the Sheet list and the index's highlighted row follow), ▲ back to sheet 1.
//   3. The last sheet (picked in the Sheet list): ▼ disabled, ▲ shows the sheet before it. 0 console errors.
//   node tests/smoke/steel-bridge-drawings-nav.mjs [--shot <png>]
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shot'), SHOT = ai > 0 ? process.argv[ai + 1] : null;
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 1000, ls: { ...SBD_SEED } });
const st = () => p.evaluate(() => ({ sheet: document.querySelector('#dwg_sheet').value, ids: [...document.querySelectorAll('#dwg_sheet option')].map(o => o.value),
  on: (document.querySelector('.dwg-idx tr.on') || {}).dataset?.dsheet, btns: [...document.querySelectorAll('.dwg-box .sdx-btns button')].map(b => b.textContent + (b.disabled ? '(off)' : '')) }));
const click = async d => { await p.click(`.dwg-box [data-dnav="${d}"]`); await p.waitForTimeout(300); };
try {
  await p.click('#tabBar [data-otab="dwg"]');
  await p.waitForSelector('.dwg-box [data-dnav="1"]', { timeout: 120000 });
  let s = await st(); const ids = s.ids;
  assert.ok(ids.length > 2, 'more than two sheets');
  assert.equal(s.sheet, ids[0]); assert.deepEqual(s.btns, ['+', '−', 'Fit', '▲(off)', '▼']);
  console.log(`  ok   sheet 1 of ${ids.length}: buttons +, −, Fit, ▲ (disabled), ▼`);
  if (SHOT) await p.locator('.dwg-pv').screenshot({ path: SHOT });
  await click(1); s = await st(); assert.equal(s.sheet, ids[1]); assert.equal(s.on, ids[1]); assert.deepEqual(s.btns, ['+', '−', 'Fit', '▲', '▼']);
  await click(-1); s = await st(); assert.equal(s.sheet, ids[0]); assert.equal(s.on, ids[0]);
  console.log('  ok   ▼ shows sheet 2 (the Sheet list and the index follow), ▲ back to sheet 1');
  await p.selectOption('#dwg_sheet', ids[ids.length - 1]); await p.waitForTimeout(300);
  s = await st(); assert.deepEqual(s.btns, ['+', '−', 'Fit', '▲', '▼(off)']);
  await click(-1); s = await st(); assert.equal(s.sheet, ids[ids.length - 2]);
  console.log('  ok   last sheet: ▼ disabled, ▲ shows the sheet before it');
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  console.log('  ok   0 console errors');
} finally { await b.close(); }
