#!/usr/bin/env node
// Browser smoke test of EXTOWN (engineer 2026-12-21, display only): apps/steel-bridge/index.html, headless Chromium, the built-in project with
// owner RIDOT, 6 ft mountable (8 in) sidewalks both sides and "Exterior not less than interior" = Yes, line G1.
//   1. Loads & LLDF tab: the two-case table and the factor table say "raised to interior; own value …" under a raised g_V; none with No;
//   2. the policy step and the report's Loads section give the own value and the setting; 0 NaN, 0 console errors.
//   node tests/smoke/steel-bridge-ext-own.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT, SBD_SUBALL } from './sbd-seed.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const tap = (p, sel) => p.$eval(sel, el => el.click());
for (const on of [true, false]) {
  const P = JSON.parse(JSON.stringify(SBD_DEFAULT));
  P.ownerRules = { ...(P.ownerRules || {}), owner: 'RIDOT' }; P.project.owner = 'RIDOT'; P.girders[0].line = 0;
  P.xs.sidewalks.L = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.R = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75;
  P.xs.lldf = { ...(P.xs.lldf || {}), extMin: on };
  const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P, null, 2) } });
  try {
    await p.waitForSelector('#tabBar [data-otab="loads"]'); await tap(p, '#tabBar [data-otab="loads"]');
    await p.waitForFunction(() => /two live-load cases/.test((document.querySelector('#out') || {}).textContent || ''), null, { timeout: 120000 });
    const r = await p.evaluate(() => ({ t: document.querySelector('#out').textContent, own: [...document.querySelectorAll('#out .ld-own')].map(e => e.textContent), wide: document.documentElement.scrollWidth - innerWidth }));
    assert.ok(!/NaN|undefined/.test(r.t), 'NaN / undefined'); assert.ok(r.wide <= 0, 'page scrolls sideways');
    if (!on) { assert.equal(r.own.length, 0); assert.deepEqual(errs, []); continue; }
    assert.ok(r.own.length >= 3); r.own.forEach(s => assert.match(s, /^raised to interior; own value \d\.\d{4} \(.+\)$/));
    assert.match(r.t, /G1's own g_?V = \d\.\d{4} \(/);
    await tap(p, '#tabBar [data-otab="rpt"]'); await tap(p, '#rp_build'); await p.waitForSelector('.rp-doc .rp-h1', { timeout: 300000 });
    const rp = await p.evaluate(() => document.querySelector('.rp-doc').textContent);
    assert.match(rp, /raised to interior; own value \d\.\d{4}/, 'report: table note'); assert.match(rp, /G1's own g_?V = \d\.\d{4} \(/, 'report: policy step note');
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); }
}
console.log('ok steel-bridge-ext-own');
