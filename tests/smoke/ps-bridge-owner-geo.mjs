#!/usr/bin/env node
// Prestressed Bridge Design (apps/ps-bridge/index.html), OGW (2026-11-30, engineer's decisions 2026-11-30): the owner geometry WARNINGS
// (shared/owner-geometry.js, engine/ownergeo.js), display only. Headless Chromium, file://, a new project (made up), owner RIDOT:
//   1. the Cross-section tab's "Owner geometry warnings" card: the derived shoulder warning with its worked step (KaTeX, no error); the
//      sidewalk curb width and approach curb reveal inputs saved in xs.dl; AASHTO: no card;
//   2. the Owner rules tab: the geometry rules table (rows own-rule-og-<id>) with this project's warning;
//   3. CTDOT: the state-highway choice; Settings › Owner and load modifiers has the three settings;
//   4. the Summary tab lists the warnings apart from the verdict; 4b. OGF: the flashing strip (yellow / red "shall") under the verdict and in the check summary; 4c. OWV: the waivers list (Summary and Report §2); the Report's §2 has "Owner geometry warnings"; 0 console errors.
//   node tests/smoke/ps-bridge-owner-geo.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000, timeout: 120000 });
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const M = PSBModel, P = M.newProject(); P.base.owner = 'RIDOT'; localStorage.setItem('psb2.project.current', M.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForFunction(() => window.PSBOwnerGeo && window.SharedOwnerGeometry, null, { timeout: 60000 }); await p.waitForTimeout(500);
  const itab = async t => { await p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t); await p.waitForTimeout(300); };
  const otab = async t => { await p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t); await p.waitForTimeout(300); };
  const setIn = async (id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(500); };
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('psb2.project.current') || 'null'));
  const card = () => p.evaluate(() => { const c = document.getElementById('card-ogw'); return c ? { txt: c.innerText, warn: [...c.querySelectorAll('.alert li')].map(l => l.innerText).join('\n'), steps: c.querySelectorAll('li[id^="st-og."]').length, kerr: c.querySelectorAll('.katex-error').length } : null; });

  // 1. the card
  await itab('xsec'); let C = await card(); assert.ok(C, 'card');
  assert.match(C.warn, /Shoulder width \(W_cc − N_L × 12 ft\)\/2 = \(39\.00 − 3 × 12\)\/2 = 1\.50 ft is less than the RIDOT minimum 4 ft/); assert.ok(C.steps >= 8, `${C.steps} steps`); assert.equal(C.kerr, 0);
  await setIn('i_xs.dl.swL.w', '5.25'); await setIn('i_xs.dl.curbW', '4'); C = await card(); assert.match(C.warn, /Left sidewalk clear width 5\.25 ft − 4\.00 in curb = 4\.92 ft/);
  let S = await saved(); assert.equal(S.xs.dl.curbW, 4); await setIn('i_xs.dl.curbH', '7'); S = await saved(); assert.equal(S.xs.dl.curbH, 7);
  ok('Cross-section tab: the card, its worked steps; the curb width and approach curb reveal saved in xs.dl');

  // 2. the Owner rules tab
  await itab('own'); const row = await p.evaluate(() => { const r = document.getElementById('own-rule-og-br.width'); return r ? r.innerText : ''; });
  assert.match(row, /2\.2\.1\.7/); assert.match(row, /Warning \(geometry\)/); assert.match(row, /Shoulder width/);
  ok('Owner rules tab: the geometry rules with this project\'s warnings');

  // 3. CTDOT and Settings
  await setIn('i_base.owner', 'CTDOT'); await itab('xsec'); assert.ok(await p.$('[id="i_xs.dl.ctState"]')); await setIn('i_xs.dl.ctState', 'no'); S = await saved(); assert.equal(S.xs.dl.ctState, 'no');
  await p.evaluate(() => window.PSBSettings.open('own')); await p.waitForTimeout(500);
  const st = await p.evaluate(() => { const d = document.querySelector('[id$="SetPane"]'); return d ? d.innerText : ''; });
  assert.match(st, /Sidewalk curb width \(owner width checks\)/); assert.match(st, /Approach curb reveal \(CTDOT curb check\)/); assert.match(st, /State-maintained highway, 2 or more lanes/);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await itab('own'); await setIn('i_base.owner', 'RIDOT');
  ok('CTDOT: the state-highway choice saved; Settings › Owner and load modifiers has the three settings');

  // 4. Summary and Report
  await otab('sum'); await p.waitForSelector('#sum-ogw', { timeout: 300000 }); assert.match(await p.locator('#sum-ogw').innerText(), /Owner geometry warnings.*not in the verdict/);
  // 4b. OGF (2026-12-10): the strip under the verdict and in the left check summary; yellow (pulsing) for a warning, red (pulsing) for a
  //     warning of a "shall" rule (RIDOT 9.4.1.4 overhang over min(d, S/2, 4 ft)); steady under prefers-reduced-motion
  const fl = () => p.evaluate(() => { const q = s => document.querySelector(s); const a = q('#sum-verdict .ogFlag'), d = q('#sbDashCol .ogFlag');
    return { sev: a && a.dataset.ogsev, dash: d && d.dataset.ogsev, dashLi: d ? d.querySelectorAll('li').length : -1, txt: a ? a.innerText : '', anim: a ? getComputedStyle(a).animationName : '', prev: a && a.previousElementSibling ? a.previousElementSibling.className : '' }; });
  await p.waitForFunction(() => document.querySelector('#sbDashCol .ogFlag'), null, { timeout: 300000 });
  let F = await fl(); assert.equal(F.sev, 'yel', JSON.stringify(F)); assert.equal(F.dash, 'yel'); assert.equal(F.dashLi, 0); assert.equal(F.prev, 'sum-verd'); assert.equal(F.anim, 'ogYel');
  assert.match(F.txt, /OWNER GEOMETRY WARNING.*\(RIDOT; \d+ warnings?.*not in the verdict\)/); assert.match(F.txt, /Warning: Shoulder width/);
  const red = await p.evaluate(() => { const Q = JSON.parse(localStorage.getItem('psb2.project.current')); Q.xs.ohL = 7;
    const h = window.PSBSummaryUI.ogFlag(Q, { tab: '' }), el = document.createElement('div'); el.innerHTML = h; const f = el.firstElementChild;
    return { sev: f.dataset.ogsev, shall: [...f.querySelectorAll('li.og-red')].map(l => l.innerText) }; });
  assert.equal(red.sev, 'red', JSON.stringify(red)); assert.equal(red.shall.length, 1); assert.match(red.shall[0], /^Shall: Left deck overhang 7\.00 ft is more than the RIDOT limit/);
  await p.emulateMedia({ reducedMotion: 'reduce' }); assert.equal((await fl()).anim, 'none'); await p.emulateMedia({ reducedMotion: 'no-preference' });
  ok('the strip under the verdict and in the left check summary: yellow for warnings, red for a "shall" exceedance, no pulse under reduced motion');
  // 4c. OWV (2026-12-10): "Owner approvals / waivers needed" right after the verdict: the geometry warnings and the owner checks failing / the
  //     owner warnings of the girder lines, one row per check over several lines
  const wv = await p.evaluate(() => { const c = document.getElementById('sum-waive'); return c ? { prev: c.previousElementSibling && c.previousElementSibling.id, rows: [...c.querySelectorAll('#sum-waive-tbl tbody tr')].map(r => [r.className, ...[...r.cells].map(x => x.innerText)]) } : null; });
  assert.ok(wv, 'waivers card'); assert.equal(wv.prev, 'sum-verdict'); assert.ok(wv.rows.some(r => r[0] === 'og-yel' && /^Warning/.test(r[1]) && /Shoulder width/.test(r[2]) && /2\.2\.1\.7/.test(r[4])), JSON.stringify(wv.rows));
  const fake = await p.evaluate(() => { const Q = JSON.parse(localStorage.getItem('psb2.project.current')); Q.xs.ohL = 7;
    const R = { checks: [], ownR: { checks: [{ id: 'fc.min', n: 'Girder f′c (RIDOT 5.2.1)', cite: 'RIDOT BDM 5.2.1', v: 4.5, lim: 5, r: 5 / 4.5, loc: 0, u: 'ksi' }] }, warns: ['RIDOT BDM 5.2.1: girder f′c = 9.00 ksi is above 8.0 ksi; a strength above 8000 psi needs State Bridge Engineer approval.', 'An AASHTO note.'] };
    const V = window.PSBSummaryUI.waiveRows(Q, [{ label: 'A on G1', R }, { label: 'A on G2', R }]); return V.rows.map(r => [r.sev, r.what, r.gs.join(', '), r.ref]); });
  assert.equal(fake[0][0], 'shall'); assert.match(fake[0][1], /^Left deck overhang 7\.00 ft/);
  const fc = fake.find(r => r[0] === 'fail'); assert.ok(fc); assert.match(fc[1], /^Girder f′c \(RIDOT 5\.2\.1\): this design 4\.50 ksi, limit 5\.00 ksi \(ratio 1\.111\)/); assert.equal(fc[2], 'A on G1, A on G2'); assert.equal(fc[3], 'RIDOT BDM 5.2.1');
  const w8 = fake.find(r => r[0] === 'warn' && /8000 psi/.test(r[1])); assert.ok(w8); assert.equal(w8[3], 'RIDOT BDM 5.2.1'); assert.ok(!fake.some(r => /AASHTO note/.test(r[1])));
  ok('Summary: "Owner approvals / waivers needed" after the verdict; shall, FAIL (one row over two lines) and owner warnings; other warnings left out');
  await otab('rpt'); await p.waitForFunction(() => document.querySelector('#rptHost .rp-doc .rp-step'), null, { timeout: 600000 }); await p.waitForTimeout(500);
  const rp = await p.evaluate(() => document.getElementById('rptHost').innerText);
  assert.match(rp, /Owner geometry warnings \(RIDOT BDM \(April 2026\); warnings only\)/); assert.match(rp, /Owner approvals \/ waivers needed \(RIDOT\)/);
  const wvR = await p.evaluate(() => { const t = [...document.querySelectorAll('#rptHost table')].find(x => /Item \(the requirement and this design\)/.test(x.textContent)); return t ? t.textContent : ''; });
  assert.match(wvR, /Warning.*Shoulder width.*RIDOT BDM 2\.2\.1\.7/s); assert.equal(await p.evaluate(() => document.querySelectorAll('#rptHost .katex-error').length), 0);
  ok('Summary tab and Report §2: the owner geometry warnings');
  assert.deepEqual(errs, []);
  console.log(`\n${n} passed`);
} finally { await b.close(); }
