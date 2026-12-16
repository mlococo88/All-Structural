#!/usr/bin/env node
// Browser smoke test of DKOH (2026-12-16): apps/steel-bridge/index.html with the built-in project, headless Chromium (tests/lib.mjs openPage):
//   1. Cross-section tab: enter the thickened overhang t_OH = 10.5 in; the Loads & LLDF tab shows its note (#ld-ohx) and G1's deck step works it;
//   2. blank removes the key (no note); 0 console errors.
//   node tests/smoke/steel-bridge-ohthick.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, ls: { ...SBD_SEED } });
const q = s => s.replace(/\./g, '\\.');
const setNum = async (id, v) => { await p.fill('#' + q(id), String(v)); await p.$eval('#' + q(id), e => e.dispatchEvent(new Event('change', { bubbles: true }))); };
try {
  await p.click('#inTabs [data-itab="xsec"]'); await p.waitForSelector('#' + q('i_deck.tOH'));
  await setNum('i_deck.tOH', 10.5);
  await p.click('#tabBar [data-otab="loads"]'); await p.waitForSelector('#out #ld-ohx', { timeout: 180000 });
  assert.match(await p.$eval('#ld-ohx', e => e.textContent), /Thickened overhang t_OH = 10\.50 in/);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^sbd2/.test(k) && /"deck"/.test(localStorage.getItem(k))) || 'null'))?.deck?.tOH ?? 'n/a'), 10.5);
  // DKOH phase 2: the 3D view draws the two overhang strips (no console errors) and the Drawings tab builds
  await p.click('#tabBar [data-otab="3d"]'); await p.waitForTimeout(4000);
  await p.click('#tabBar [data-otab="dwg"]'); await p.waitForTimeout(4000);
  await p.click('#inTabs [data-itab="xsec"]'); await p.waitForSelector('#' + q('i_deck.tOH'));
  await setNum('i_deck.tOH', '');
  await p.click('#tabBar [data-otab="loads"]'); await p.waitForSelector('#out #o_lg', { timeout: 180000 }); await p.waitForTimeout(1500);
  assert.equal(await p.$('#out #ld-ohx'), null, 'blank: no thickened overhang');
  assert.deepEqual(errs, [], 'console errors');
} finally { await b.close(); }
console.log('ok steel-bridge-ohthick');
