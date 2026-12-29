#!/usr/bin/env node
// Browser smoke test of MCURB and GD14 (engineer's decisions 2026-12-03): apps/steel-bridge/index.html, headless Chromium, the built-in project
// with owner MassDOT, an 8 in (mountable) 6 ft sidewalk on the left (75 psf) and an added DC2 line load 0.5 klf at 1.0 ft, "two adjacent beams".
//   1. Loads & LLDF tab: the two-case card names AASHTO 3.6.1.6 (MassDOT) and the m basis 3.6.1.1.2; the dead-load card has the note
//      #ld-two-relief (the relief ignored); the worked step dl.G2.u0 says so;
//      SB2CASE (2026-12-29): the worked steps card works case 1 and case 2; the table's case 2 g_M link opens the step in case 2's part;
//   2. Analysis tab: the "Includes:" line of M names the MassDOT two live-load cases;
//      SBPL (2026-12-29): the two cases side by side (its own sub-tab first, one row per case and effect, the governing one marked, a link opens its step),
//      the pedestrian load's own columns (station table M and V, reactions) and lines (both graphics, switched off by its chip); every link leads to a step;
//   3. Report: the Loads section has the two-case note and the relief note; 0 KaTeX errors; 0 console errors.
//   node tests/smoke/steel-bridge-massdot-curb.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT, SBD_SUBALL } from './sbd-seed.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const P = JSON.parse(JSON.stringify(SBD_DEFAULT));
P.ownerRules = { ...(P.ownerRules || {}), owner: 'MassDOT' }; P.project.owner = 'MassDOT';
P.xs.sidewalks.L = { w: 6, t: 8, fence: null, fenceX: null }; P.xs.sidewalks.ped = 75; P.girders[0].line = 0;
P.xs.extra = [{ name: 'Utility bracket', cat: 'DC2', x: 1.0, plf: 0.5, dist: 'two' }];
const tap = (p, sel) => p.$eval(sel, el => el.click());
const settle = (p, t = 240000) => p.waitForFunction(() => !document.querySelector('#out .alert.stale:not([hidden])') && !/Calculating/.test((document.querySelector('#out') || {}).textContent || ''), null, { timeout: t });

const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P, null, 2) } });
try {
  await p.waitForSelector('#tabBar [data-otab="loads"]');
  await tap(p, '#tabBar [data-otab="loads"]'); await p.waitForSelector('#out #ld-two-relief', { timeout: 120000 });
  const t = await p.evaluate(() => document.querySelector('#out').textContent);
  assert.match(t, /AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.6 \(MassDOT, engineer 2026-12-03\): two live-load cases \(mountable left sidewalk\)/);
  assert.match(t, /on the girders that take it \(AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.1\.2, C3\.6\.1\.1\.2\)/);
  assert.match(await p.$eval('#ld-two-relief', e => e.textContent), /relief\) −P·a\/S .* is ignored, taken as 0 \(engineer's decision 2026-12-03/);
  assert.ok(!/NaN|undefined/.test(t), 'NaN / undefined on the Loads tab');
  assert.deepEqual(await p.$$eval('#out .ld-case', q => q.map(e => e.dataset.case)), ['c1', 'c2', 'same']);
  const lk = await p.$$eval('#out a.wk', q => q.map(a => a.getAttribute('href')).find(h => /^#st-c2\.df\.s0\.G\d+\.gM$/.test(h))); assert.ok(lk, 'the case 2 g_M link');
  await tap(p, `#out a.wk[href="${lk}"]`); await p.waitForFunction(h => { const e = document.getElementById(h.slice(1)), d = e && e.closest('details.sg-t'); return !!d && d.open && d.dataset.sgk === 'c2:gov'; }, lk, { timeout: 30000 });
  assert.equal(await p.$$eval('#out .katex-error', q => q.length), 0);
  await tap(p, '#tabBar [data-otab="an"]');
  await p.waitForFunction(() => document.querySelector('#anCalc') || document.querySelector('#an-diag'), null, { timeout: 120000 });
  if (await p.$('#out .alert.stale:not([hidden]) #anCalc')) await tap(p, '#anCalc');
  await settle(p); await p.waitForSelector('#out .an-incl[data-incl="M"]', { timeout: 240000 });
  assert.match(await p.$eval('#out .an-incl[data-incl="M"]', c => c.textContent), /MassDOT two live-load cases \(AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.6/);
  // SBPL
  const an = await p.evaluate(() => { const out = document.querySelector('#out'), hd = t => [...t.querySelectorAll('thead th')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), T = [...out.querySelectorAll('table')].map(hd);
    const L = [...out.querySelectorAll('a.wk')].map(a => a.getAttribute('href').slice(1)), ids = [...out.querySelectorAll('[id]')].map(e => e.id);
    return { subs: [...out.querySelectorAll('.subTabs button')].map(b => b.textContent), rows: [...out.querySelectorAll('#an-cases-t tbody tr')].map(q => q.textContent), one: document.querySelector('#an-cases-pl').textContent, T, bad: L.filter(h => !document.getElementById(h)), dup: ids.filter((v, i) => ids.indexOf(v) !== i),
      no: out.querySelectorAll('[id^="st-an.PL.ck."].no').length, ck: out.querySelectorAll('[id^="st-an.PL.ck."]').length, kx: out.querySelectorAll('.katex-error').length, nan: /NaN|undefined/.test(out.textContent), leg: document.querySelector('#an-diag').textContent, chips: [...document.querySelectorAll('#gfx_an .vk-chips button')].map(b => b.textContent.trim()) }; });
  assert.equal(an.subs[0], 'Live-load cases'); assert.ok(an.rows.length >= 2 * 5 + 3, 'rows'); assert.equal(an.rows.filter(t => /governs|equal; case 1 used/.test(t)).length, (an.rows.length - 3) / 2, 'one case taken for each effect');
  assert.match(an.one, /kip-ft in case 1 and .* kip-ft in case 2/); assert.match(an.one, /The pedestrian load is [\d.]+ kip-ft unfactored and [\d.]+ kip-ft factored/);
  assert.ok(an.T.some(h => h[0] === 'x (ft)' && h.includes('MPL max') && h.includes('Case max / min')), 'station table: PL and case columns ' + JSON.stringify(an.T.filter(h => /x/.test(h[0])))); assert.ok(an.T.some(h => h[0] === 'Support' && h.includes('PL max') && h.includes('Case')), 'reactions: PL and case columns');
  assert.deepEqual([an.bad, an.dup, an.no, an.kx, an.nan], [[], [], 0, 0, false]); assert.ok(an.ck >= 2); assert.match(an.leg, /PL max/); assert.ok(an.chips.includes('MPL max'), 'the PL chip');
  const nS = () => p.$$eval('#gfx_an svg polyline.s4, #gfx_an svg path.s4', q => q.length), s0 = await nS(); await p.$$eval('#gfx_an .vk-chips button', q => q.find(b => /PL max/.test(b.textContent)).click()); await p.waitForTimeout(200); assert.ok(s0 > 0 && await nS() < s0, 'the PL line switched off');
  await tap(p, '#an-cases-t a.wk[href$=".c2.u"]'); await p.waitForFunction(() => { const d = document.querySelector('#an-cases details.sg-t'); return d && d.open; }, null, { timeout: 30000 });
  await p.selectOption('#an_view', 'V'); await p.waitForFunction(() => [...document.querySelectorAll('#out th')].some(e => e.textContent === 'VPL min'), null, { timeout: 30000 });
  await tap(p, '#tabBar [data-otab="rpt"]'); await tap(p, '#rp_build'); await p.waitForSelector('.rp-doc .rp-h1', { timeout: 300000 });
  const rp = await p.evaluate(() => { const d = document.querySelector('.rp-doc'); return { t: d.textContent, k: d.querySelectorAll('.katex-error').length }; });
  assert.match(rp.t, /With a sidewalk the more severe of two cases governs \(AASHTO LRFD 10th Ed\. Art\. 3\.6\.1\.6 \(MassDOT/);
  assert.match(rp.t, /Worked steps \(dead loads; live-load case 1\)/); assert.match(rp.t, /the distribution factors here are case 1's; case 2 is worked in the section before this one/);
  assert.match(rp.t, /Two live-load cases side by side \(Strength I\)/); assert.match(rp.t, /Check by statics: pedestrian moment/);
  assert.match(rp.t, /Two adjacent beams, a load outside the exterior girder/); assert.equal(rp.k, 0);
  assert.deepEqual(errs, [], 'console errors');
  console.log('ok steel-bridge-massdot-curb');
} finally { await b.close(); }
