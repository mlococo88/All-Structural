#!/usr/bin/env node
// Browser smoke test of SBXMIN (engineer 2026-12-30; before: EXTOWN, 2026-12-21): apps/steel-bridge/index.html, headless Chromium, the built-in project
// with owner RIDOT, 6 ft mountable (8 in) sidewalks both sides and the former setting "Exterior not less than interior" saved at Yes and at No, line G1.
//   1. both: the same Loads & LLDF numbers, no factor raised to the interior one; the note (capacity, Art. 2.5.2.7.1) on the input and output tabs,
//      its link opens the Flexure tab; the former setting named only for the project saved with it; no such input left; the saved value kept;
//   2. the note on Auto design and in the report's Loads section; 0 NaN, 0 console errors.
//   node tests/smoke/steel-bridge-ext-own.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT, SBD_SUBALL } from './sbd-seed.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const tap = (p, sel) => p.$eval(sel, el => el.click());
const nums = [];
for (const on of [true, false]) {
  const P = JSON.parse(JSON.stringify(SBD_DEFAULT));
  P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT' }; P.project.owner = 'RIDOT'; P.girders[0].line = 0; P.girders[0].lines = [0, 1, 2, 3, 4];   // one type on every line, so there is an interior girder to compare with
 
  P.xs.sidewalks.L = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.R = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75;
  P.xs.lldf = { ...(P.xs.lldf || {}), extMin: on };
  const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P, null, 2) } });
  try {
    await p.waitForSelector('#tabBar [data-otab="loads"]'); await tap(p, '#tabBar [data-otab="loads"]');
    await p.waitForFunction(() => /two live-load cases/.test((document.querySelector('#out') || {}).textContent || ''), null, { timeout: 120000 });
    const r = await p.evaluate(() => ({ t: document.querySelector('#out').textContent, own: document.querySelectorAll('#out .ld-own').length, note: (document.querySelector('#ld-xmin-out') || {}).textContent || '',
      rows: [...document.querySelectorAll('#out table td')].map(e => e.textContent).join('|'), wide: document.documentElement.scrollWidth - innerWidth }));
    assert.ok(!/NaN|undefined/.test(r.t), 'NaN / undefined'); assert.ok(r.wide <= 0, 'page scrolls sideways'); nums.push(r.rows);
    assert.equal(r.own, 0); assert.doesNotMatch(r.t, /raised to interior|exterior factors not less than the interior/);
    assert.match(r.note, /takes its own live load distribution factors/); assert.match(r.note, /Art\. 2\.5\.2\.7\.1/); assert.equal(/saved with the former setting/.test(r.note), on);
    await tap(p, '#inTabs [data-itab="loads"]'); await p.waitForSelector('#ld-xmin-note', { state: 'attached' });
    assert.equal(await p.$eval('#ld-xmin-note', e => /saved with the former setting/.test(e.textContent)), on); assert.equal(await p.$('[id="i_xs.lldf.extMin"]'), null, 'no such input left');
    await tap(p, '#ld-xmin-note [data-gotab="flex"]'); await p.waitForFunction(() => document.querySelector('#tabBar [data-otab="flex"]').getAttribute('aria-selected') === 'true', null, { timeout: 60000 });
    await p.waitForSelector('#fx-xc', { state: 'attached', timeout: 120000 });
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current')).xs.lldf.extMin), on, 'the saved value is kept');
    if (!on) { assert.deepEqual(errs, []); continue; }
    await tap(p, '#inTabs [data-itab="ad"]'); await p.waitForSelector('#ad-xcap', { state: 'attached' });
    await tap(p, '#tabBar [data-otab="rpt"]'); await tap(p, '#rp_build'); await p.waitForSelector('.rp-doc .rp-h1', { timeout: 300000 });
    const rp = await p.evaluate(() => document.querySelector('.rp-doc').textContent);
    assert.match(rp, /takes its own live load distribution factors/, 'report: note'); assert.match(rp, /saved with the former setting/); assert.doesNotMatch(rp, /raised to interior/);
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); }
}
assert.equal(nums[0], nums[1], 'the former setting changes no number');
console.log('ok steel-bridge-ext-own');
