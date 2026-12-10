#!/usr/bin/env node
// Browser smoke test of HYB (2026-12-08): the Steel Bridge app's "Hybrid girder" card (Section properties tab) and report section, on the
// built-in bridge with a hybrid section (top flange 50W, bottom flange HPS70W, web 50W) and without (the built-in bridge, one grade):
//   1. hybrid: the Section properties tab shows the Hybrid girder card (R_h 0.960 of segment 1, positive; the steel section's 1.000; the
//      Art. 6.10.1.3 requirement OK); its "§" link opens the worked R_h step; its Flexure tab link opens that tab; 0 console errors;
//   2. the Report tab lists "Hybrid girder" after Section properties, ticked; the built report has it as section 9, no unresolved §, no
//      KaTeX error, no NaN / undefined;
//   3. one grade: no card, no section in the list or the report;
//   4. HYB-1 (2026-12-08): web HPS70W, flanges 50W: the cap warning (60 ksi) on the card and the Materials tab, the worked step on the tab;
//      flanges HPS70W, web 36: the Materials tab's N.G. of the Art. 6.10.1.3 minimum web yield strength.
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
    assert.match(t, /Hybrid section: minimum web yield strength \(requirement\)/); assert.match(t, /OK/); assert.match(t, /an N\.G\. fails the verdict/); assert.match(t, /the web is not stronger than a flange: not limited/); assert.doesNotMatch(t, /web yield strength limited/);   // HYB-1
    const go = await p.evaluate(() => { const c = [...document.querySelectorAll('#out .sec')].find(s => /^Hybrid girder/.test(s.querySelector('.secHead').textContent)); const a = c.querySelector('a.wk'); return a.getAttribute('href'); });
    assert.equal(go, '#st-rh.cn.Rh');
    assert.ok(await p.evaluate(() => !!document.getElementById('st-rh.cn.Rh')), 'the worked R_h step is on the tab');
    await p.click('#out a[data-otabgo="flex"]'); await p.waitForFunction(() => document.querySelector('#tabBar [data-otab="flex"]').getAttribute('aria-selected') === 'true');
    // the Report tab: the section list and the report
    await p.click('#tabBar [data-otab="rpt"]'); await p.waitForSelector('#rp_build');
    await p.evaluate(() => { const d = document.getElementById('rp_opts'); if (d) d.open = true; }); await p.waitForTimeout(50);   // RPOPT: the report options row is closed by default
    const lst = await p.evaluate(() => document.querySelector('#out').innerText);
    assert.match(lst, /Section properties[\s\S]{0,40}Hybrid girder[\s\S]{0,40}Flexure/, 'listed after Section properties');
    await p.click('#rp_build'); await p.waitForSelector('.rp-doc .rp-step', { timeout: 180000 });
    const s = await p.evaluate(() => ({ secs: [...document.querySelectorAll('.rp-doc .rp-h1')].map(h => h.textContent.trim()), bad: document.querySelectorAll('.rp-doc .rp-bad').length, kErr: document.querySelectorAll('.rp-doc .katex-error').length, text: document.querySelector('.rp-doc').innerText }));
    assert.equal(s.secs.length, 21, s.secs.join(' | '));   // DBAS (2026-12-09): + the design-basis appendix assert.ok(/^9\. Hybrid girder/.test(s.secs[8]), s.secs[8]); assert.ok(/^8\. Section properties/.test(s.secs[7]));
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
// HYB-1 (engineer decision 2026-12-08): web HPS70W with 50W flanges: the web F_y used is limited to 1.20(50) = 60 ksi (Art. 6.10.1.3): the
// warning on the card (with its § link to the worked step) and on the Materials tab; flanges HPS70W, web 36: the minimum web requirement N.G.
{ const CP = JSON.parse(JSON.stringify(SBD_DEFAULT)); CP.materials.steel = { top: '50W', bot: '50W', web: 'HPS70W' };
  const { b, p, errs } = await openPage(FILE, { ls: seed(CP) });
  try {
    await p.waitForSelector('#tabBar [data-otab="sec"]'); await p.click('#tabBar [data-otab="sec"]');
    await p.waitForFunction(() => [...document.querySelectorAll('#out .secHead')].some(h => /^Hybrid girder/.test(h.textContent)), null, { timeout: 60000 });
    const t = await cardOf(p);
    assert.match(t, /Warning: web yield strength limited \(Art\. 6\.10\.1\.3\)/); assert.match(t, /= 60\.00 ksi in place of 70/);
    assert.ok(await p.evaluate(() => !!document.getElementById('st-fyw.Fywu')), 'the worked cap step is on the tab');
    await p.click('#inTabs [data-itab="mat"]'); await p.waitForSelector('#mat-fyw');
    assert.match(await p.$eval('#mat-fyw', e => e.textContent), /60\.00 ksi/); assert.equal(await p.$('#mat-webmin'), null);
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); } }
{ const NG = JSON.parse(JSON.stringify(SBD_DEFAULT)); NG.materials.steel = { top: 'HPS70W', bot: 'HPS70W', web: '36' };
  const { b, p, errs } = await openPage(FILE, { ls: seed(NG) });
  try {
    await p.waitForSelector('#inTabs [data-itab="mat"]'); await p.click('#inTabs [data-itab="mat"]'); await p.waitForSelector('#mat-webmin');
    assert.match(await p.$eval('#mat-webmin', e => e.textContent), /N\.G\..*49\.00 ksi.*fails the verdict/); assert.equal(await p.$('#mat-fyw'), null);
    assert.deepEqual(errs, [], 'console errors');
  } finally { await b.close(); } }
console.log(`steel-bridge-hybrid: ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
