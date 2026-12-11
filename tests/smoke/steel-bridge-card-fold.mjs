#!/usr/bin/env node
// SECOL (2026-12-10, engineer's request): the output tabs' cards fold on a click on their header bar (apps/steel-bridge/index.html,
// anchor SECOL), headless Chromium (tests/lib.mjs openPage), display only:
//   1. Flexure tab: every card has a fold toggle; two cards folded by a click hide their bodies, the other cards stay open;
//   2. the folds are kept across a tab switch and a page reload (key sbd2.secCollapsed; numbers in the title stored as #, so a
//      location card keeps its fold when the location changes);
//   3. a second click opens the card again and removes it from the stored list;
//   4. 0 console errors.
//   node tests/smoke/steel-bridge-card-fold.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const t0 = Date.now();
const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
let { b, p, errs } = await openPage(FILE, { vw: 1600, vh: 1000, ls: { ...SBD_SEED } });
const ready = () => p.waitForFunction(() => document.querySelectorAll('#out .secTog').length >= 3, null, { timeout: 180000 });
const state = () => p.evaluate(() => [...document.querySelectorAll('#out .sec')].filter(s => s.querySelector(':scope > .secTog')).map(s => ({
  t: s.querySelector(':scope > .secHead').textContent.trim(), col: s.classList.contains('secCol'),
  body: [...s.children].filter(c => !c.classList.contains('secHead')).some(c => c.offsetHeight > 0) })));
try {
  await p.click('#tabBar [data-otab="flex"]'); await p.evaluate(() => window.SBDSubTabs.pick('All')); await ready();   // every card (SUBT)
  const s0 = await state();
  assert.ok(s0.length >= 3 && s0.every(s => !s.col && s.body), 'all cards open at first');
  const hs = await p.$$('#out .secHead.secTog'); await hs[1].click(); await hs[2].click(); await p.waitForTimeout(200);
  const s1 = await state();
  assert.deepEqual(s1.map(s => s.col), s0.map((_, i) => i === 1 || i === 2), 'cards 2 and 3 folded');
  assert.ok(s1.filter(s => s.col).every(s => !s.body), 'folded bodies hidden');
  await p.click('#tabBar [data-otab="sum"]'); await p.waitForTimeout(2000);
  await p.click('#tabBar [data-otab="flex"]'); await ready(); await p.waitForTimeout(300);
  assert.deepEqual((await state()).map(s => s.col), s1.map(s => s.col), 'folds kept across a tab switch');
  const stored = await p.evaluate(() => localStorage.getItem('sbd2.secCollapsed'));
  assert.ok(!/\d/.test(Object.keys(JSON.parse(stored)).join()), `numbers stored as # (${stored})`);
  const ls = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
  assert.deepEqual(errs, [], 'console errors');
  await b.close();
  ({ b, p, errs } = await openPage(FILE, { vw: 1600, vh: 1000, ls }));
  await p.click('#tabBar [data-otab="flex"]'); await ready(); await p.waitForTimeout(300);
  assert.deepEqual((await state()).map(s => s.col), s1.map(s => s.col), 'folds kept across a reload');
  await (await p.$$('#out .secHead.secTog'))[1].click(); await p.waitForTimeout(200);
  const s2 = await state();
  assert.ok(!s2[1].col && s2[1].body && s2[2].col, 'a second click opens the card');
  assert.equal(Object.keys(JSON.parse(await p.evaluate(() => localStorage.getItem('sbd2.secCollapsed')))).length, 1, 'opened card removed from the stored list');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  Flexure: ${s0.length} cards foldable; 2 folded, kept across a tab switch and a reload; reopened by a second click; 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1;
} finally { await b.close(); }
