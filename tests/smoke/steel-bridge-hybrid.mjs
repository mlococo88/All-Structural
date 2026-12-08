#!/usr/bin/env node
// Browser smoke test of HYB (2026-12-08): the Steel Bridge app's "Hybrid girder" card (Section properties tab) and report section, on the
// built-in bridge with a hybrid section (top flange 50W, bottom flange HPS70W, web 50W) and without (the built-in bridge, one grade):
//   1. hybrid: the Section properties tab shows the Hybrid girder card (R_h 0.960 of segment 1, positive; the steel section's 1.000; the
//      Art. 6.10.1.3 requirement OK); its "§" link opens the worked R_h step; its Flexure tab link opens that tab; 0 console errors;
//   2. the Report tab lists "Hybrid girder" after Section properties, ticked; the built report has it as section 9, no unresolved §, no
//      KaTeX error, no NaN / undefined;
//   3. one grade: no card, no section in the list or the report.
//   node tests/smoke/steel-bridge-hybrid.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT } from './sbd-seed.mjs';

const t0 = Date.now(), FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const seed = P => ({ 'sbd2.project.current': JSON.stringify(P, null, 2) });
const HY = JSON.parse(JSON.stringify(SBD_DEFAULT)); HY.materials.steel = { top: '50W', bot: 'HPS70W', web: '50W' };
const cardOf = p => p.evaluate(() => { const c = [...document.querySelectorAll('#out .sec')].find(s => /^Hybrid girder/.test(s.querySelector('.secHead').textContent)); return c ? c.innerText : null; });

{ const { b, p, errs } = await openPage(FILE, { ls: seed(HY) });
  try {
    await p.waitForSelector('#tabBar [data-otab="sec"]'); await p.click('#tabBar [data-otab="sec"]');
    await p.waitForFunction(() => [...document.querySelectorAll('#out .secHead')].some(h => /^Hybrid girder/.test(h.textContent)), null, { timeout: 60000 });
    const t = await cardOf(p);
    assert.match(t, /Web 50W \(50 ksi\), top flange 50W \(50 ksi\), bottom flange HPS70W \(70 ksi\)/); assert.match(t, /0\.960/); assert.match(t, /1\.000/);
    assert.match(t, /Hybrid section: minimum web yield strength \(requirement\)/); assert.match(t, /OK/); assert.match(t, /no other check, ratio or verdict reads it/);
    const go = await p.evaluate(() => { const c = [...document.querySelectorAll('#out .sec')].find(s => /^Hybrid girder/.test(s.querySelector('.secHead').textContent)); const a = c.querySelector('a.wk'); return a.getAttribute('href'); });
    assert.equal(go, '#st-rh.cn.Rh');
    assert.ok(await p.evaluate(() => !!document.getElementById('st-rh.cn.Rh')), 'the worked R_h step is on the tab');
    await p.click('#out a[data-otabgo="flex"]'); await p.waitForFunction(() => document.querySelector('#tabBar [data-otab="flex"]').getAttribute('aria-selected') === 'true');
    // the Report tab: the section list and the report
    await p.click('#tabBar [data-otab="rpt"]'); await p.waitForSelector('#rp_build');
    const lst = await p.evaluate(() => document.querySelector('#out').innerText);
    assert.match(lst, /Section properties[\s\S]{0,40}Hybrid girder[\s\S]{0,40}Flexure/, 'listed after Section properties');
    await p.click('#rp_build'); await p.waitForSelector('.rp-doc .rp-step', { timeout: 180000 });
    const s = await p.evaluate(() => ({ secs: [...document.querySelectorAll('.rp-doc .rp-h1')].map(h => h.textContent.trim()), bad: document.querySelectorAll('.rp-doc .rp-bad').length, kErr: document.querySelectorAll('.rp-doc .katex-error').length, text: document.querySelector('.rp-doc').innerText }));
    assert.equal(s.secs.length, 20, s.secs.join(' | ')); assert.ok(/^9\. Hybrid girder/.test(s.secs[8]), s.secs[8]); assert.ok(/^8\. Section properties/.test(s.secs[7]));
    assert.equal(s.bad, 0, 'unresolved § references'); assert.equal(s.kErr, 0, 'KaTeX errors'); assert.ok(!/NaN|undefined|\[object/.test(s.text), 'NaN / undefined');
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); } }

{ const { b, p, errs } = await openPage(FILE, { ls: seed(SBD_DEFAULT) });
  try {
    await p.waitForSelector('#tabBar [data-otab="sec"]'); await p.click('#tabBar [data-otab="sec"]');
    await p.waitForFunction(() => [...document.querySelectorAll('#out .secHead')].some(h => /^Section properties/.test(h.textContent)), null, { timeout: 60000 });
    assert.equal(await cardOf(p), null, 'no Hybrid girder card for one grade');
    await p.click('#tabBar [data-otab="rpt"]'); await p.waitForSelector('#rp_build');
    assert.doesNotMatch(await p.evaluate(() => document.querySelector('#out').innerText), /Hybrid girder/);
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); } }
console.log(`steel-bridge-hybrid: ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
