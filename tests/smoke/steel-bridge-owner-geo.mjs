#!/usr/bin/env node
// Steel Bridge Design (apps/steel-bridge/index.html), OGW (2026-11-30, engineer's decisions 2026-11-30): the owner geometry WARNINGS
// (shared/owner-geometry.js, engine/ownergeo.js), display only. Headless Chromium, file://, a new project:
//   1. AASHTO: no "Owner geometry warnings" card; RIDOT: the card on the Cross-section tab lists the warnings with a "worked" link to each
//      step; the link opens the Loads & LLDF tab's card "Owner geometry warnings" at that step, with every worked step (KaTeX, no error)
//      (IOUT, 2026-12-04: the worked steps moved there from the input tab); the sidewalk curb width and approach curb reveal inputs on the
//      Sidewalks card, saved in the project;
//   2. CTDOT: the "State-maintained highway, 2 or more lanes" choice on the card; "No" saves xs.ctState 'no';
//   3. Settings window: the three settings in "Owner and load modifiers";
//   4. Summary tab: the warnings listed apart from the verdict (the verdict itself: tests/engine hashes, PR description); OGF (2026-12-10): the
//      strip beside the verdict and in the left check summary (yellow warning, red "shall" exceedance, no pulse under reduced motion);
//      OWV (2026-12-10): the "Owner approvals / waivers needed" table (Summary tab) and its Report subsection;
//   5. Report: the Summary section's "Owner geometry warnings" with the rule table and the worked steps; 0 KaTeX / console errors.
//   node tests/smoke/steel-bridge-owner-geo.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
try {
  await p.waitForFunction(() => window.SBDOwnerGeo && window.SharedOwnerGeometry && document.querySelector('#inTabs [data-itab="proj"]') && document.getElementById('out').innerText.length > 20, null, { timeout: 120000 });
  const otab = async t => { await p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t); await p.waitForTimeout(250); };
  const itab = async t => { await p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t); await p.waitForTimeout(200); };
  const setIn = async (id, v) => { await p.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(400); };
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current') || 'null'));
  const card = () => p.evaluate(() => { const c = document.getElementById('xs-og'); return c ? { txt: c.innerText, warn: [...c.querySelectorAll('.alert li')].map(l => l.innerText).join('\n'), links: c.querySelectorAll('a[data-ogstep]').length, steps: c.querySelectorAll('li[id^="st-og."]').length, kerr: c.querySelectorAll('.katex-error').length } : null; });
  const outCard = () => p.evaluate(() => { const c = document.getElementById('ld-og'); return c ? { txt: c.innerText, steps: c.querySelectorAll('li[id^="st-og."]').length, kerr: c.querySelectorAll('.katex-error').length } : null; });

  // 1. AASHTO, then RIDOT
  await itab('xsec'); assert.equal(await card(), null);
  await itab('proj'); await setIn('i_ownerRules.owner', 'RIDOT'); await itab('xsec');
  let C = await card(); assert.ok(C, 'card'); assert.match(C.txt, /RIDOT geometry warnings/); assert.match(C.txt, /overhang to fascia girder depth o\/d = 3\.25\/5\.16 = 0\.63 is over 0\.6 \(RIDOT BDM 9\.4\.1\.4\)/);
  assert.match(C.txt, /Shoulder width \(W_cc − N_L × 12 ft\)\/2/); assert.ok(C.links >= 4 && C.steps === 0, JSON.stringify(C)); assert.equal(C.kerr, 0);
  await p.evaluate(() => document.querySelector('#xs-og a[data-ogstep="og.ridot.sh"]').click()); await p.waitForSelector('#out [id="st-og.ridot.sh"]', { timeout: 120000 });
  assert.equal(await p.evaluate(() => document.querySelector('#tabBar [data-otab="loads"]').getAttribute('aria-selected')), 'true');
  const O = await outCard(); assert.ok(O && O.steps >= 10, JSON.stringify(O)); assert.equal(O.kerr, 0); assert.match(O.txt, /RIDOT geometry warnings/);
  assert.ok(await p.evaluate(() => document.querySelector('#out [id="st-og.ridot.sh"]').closest('details').open));
  await setIn('i_xs.sidewalks.L.w', '5.25'); await setIn('i_xs.sidewalks.curbW', '4');
  ok('AASHTO: no card; RIDOT: the warnings with their worked steps and links');
  const S1 = await saved(); if (S1) assert.equal(S1.xs.sidewalks.curbW, 4);
  C = await card(); assert.match(C.warn, /Left sidewalk clear width 5\.25 ft − 4\.00 in curb = 4\.92 ft is less than the RIDOT minimum 5 ft/);
  await setIn('i_xs.sidewalks.curbW', '3'); C = await card(); assert.doesNotMatch(C.warn, /Left sidewalk clear width/);
  ok('curb width input: saved; 4 in -> 4.92 ft warning, 3 in -> 5.00 ft no warning');

  // 2. CTDOT
  await itab('proj'); await setIn('i_ownerRules.owner', 'CTDOT'); await itab('xsec');
  assert.equal(await p.locator('#i_xs\\.ctState').inputValue(), 'yes'); await setIn('i_xs.ctState', 'no');
  const S2 = await saved(); if (S2) assert.equal(S2.xs.ctState, 'no'); C = await card(); assert.match(C.txt, /CTDOT geometry|No owner geometry warning/);
  ok('CTDOT: the state-highway choice on the card (default yes; No saved)');

  // 3. Settings
  await p.evaluate(() => window.SBDSettings.open('own')); await p.waitForTimeout(400);
  const st = await p.evaluate(() => { const d = document.getElementById('sbSetPane'); return d ? d.innerText : ''; });
  assert.match(st, /Sidewalk curb width \(owner width checks\)/); assert.match(st, /Approach curb reveal \(CTDOT curb check\)/);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('Settings › Owner and load modifiers: the curb width, approach curb reveal and state-highway settings');

  // 4. Summary (RIDOT)
  await itab('proj'); await setIn('i_ownerRules.owner', 'RIDOT');
  await otab('sum'); await p.waitForFunction(() => /Up to date/.test((document.querySelector('#out .sum-run') || {}).textContent || ''), null, { timeout: 400000 });
  const sm = await p.locator('#sum-ogw').innerText(); assert.match(sm, /Owner geometry warnings.*not in the verdict/);
  assert.ok(await p.evaluate(() => document.querySelectorAll('#sum-ogw + ul.sum-list li').length) >= 3);
  ok('Summary tab: the owner geometry warnings listed apart from the verdict');
  // 4b. OGF (2026-12-10): the strip beside the verdict and in the left check summary; yellow (pulsing) for "should" warnings, red (pulsing) for a
  //     warning of a 'shall-check' rule (RIDOT 9.4.1.4 overhang over min(d, S/2, 4 ft)); steady under prefers-reduced-motion
  const fl = () => p.evaluate(() => { const q = s => document.querySelector(s); const a = q('#sum-verdict .ogFlag'), d = q('#sbDashCol .ogFlag');
    return { sev: a && a.dataset.ogsev, dash: d && d.dataset.ogsev, txt: a ? a.innerText : '', anim: a ? getComputedStyle(a).animationName : '', next: a && a.previousElementSibling ? a.previousElementSibling.className : '' }; });
  let F = await fl(); assert.equal(F.sev, 'yel', JSON.stringify(F)); assert.equal(F.dash, 'yel'); assert.equal(await p.evaluate(() => document.querySelectorAll('#sbDashCol .ogFlag li').length), 0); assert.equal(F.next, 'sum-verd'); assert.equal(F.anim, 'ogYel');
  assert.match(F.txt, /OWNER GEOMETRY WARNING.*\(RIDOT; \d+ warnings?.*not in the verdict\)/); assert.match(F.txt, /Warning: Left overhang to fascia girder depth o\/d/);
  const red = await p.evaluate(() => { const P = JSON.parse(JSON.stringify(window.SBDOwnerGeo && JSON.parse(localStorage.getItem('sbd2.project.current')))); P.xs.ohL = 6;
    const h = window.SBDSummaryUI.ogFlag(P, { tab: '' }), el = document.createElement('div'); el.innerHTML = h; const f = el.firstElementChild;
    return { sev: f.dataset.ogsev, shall: [...f.querySelectorAll('li.og-red')].map(l => l.innerText) }; });
  assert.equal(red.sev, 'red'); assert.equal(red.shall.length, 1); assert.match(red.shall[0], /^Shall: Left deck overhang 6\.00 ft is more than the RIDOT limit min\(d, S\/2, 4 ft\)/);
  await p.emulateMedia({ reducedMotion: 'reduce' }); assert.equal((await fl()).anim, 'none'); await p.emulateMedia({ reducedMotion: 'no-preference' });
  ok('the strip beside the verdict and in the left check summary: yellow for warnings, red for a "shall" exceedance, no pulse under reduced motion');
  // 4c. OWV (2026-12-10): "Owner approvals / waivers needed": the geometry warnings and the girder check items failing a RIDOT rule, one row per check
  const wv = await p.evaluate(() => [...document.querySelectorAll('#sum-waive-tbl tbody tr')].map(r => [...r.cells].map(c => c.innerText)));
  assert.ok(wv.length >= 6, JSON.stringify(wv)); assert.deepEqual(wv[0].slice(0, 1), ['Warning']); assert.match(wv[0][1], /o\/d = 3\.25\/5\.16 = 0\.63 is over 0\.6/); assert.equal(wv[0][3], 'RIDOT BDM 9.4.1.4');
  const ts8 = wv.find(r => /TS8 Owner: stiffener and connection plate details/.test(r[1])); assert.ok(ts8 && ts8[0] === 'FAIL' && /^15 items: .*\+ 12 more; Interior on G2, Interior on G3, Interior on G4$/.test(ts8[2]), JSON.stringify(ts8));
  assert.ok(wv.some(r => r[0] === 'FAIL' && /CF11 Owner: cross-frame and diaphragm details/.test(r[1]) && /RIDOT BDM 6\.4\.3/.test(r[3])));
  assert.ok(wv.some(r => r[0] === 'FAIL' && /Owner design rating target, HL-93 Inventory: RF 0\.\d\d < 1\.10/.test(r[1])));
  assert.equal(new Set(wv.map(r => r.join('|'))).size, wv.length);
  ok(`Owner approvals / waivers needed: ${wv.length} rows (geometry warnings, TS8 one row of 15 items, CF11, the rating target)`);

  // 5. Report
  await otab('rpt'); await p.waitForSelector('#rp_build'); await p.click('#rp_build'); await p.waitForSelector('.rp-doc, .rp-refs', { timeout: 400000 }); await p.waitForTimeout(500);
  const rp = await p.evaluate(() => document.getElementById('out').innerText);
  assert.match(rp, /Owner geometry warnings \(RIDOT BDM \(April 2026\); warnings only\)/); assert.match(rp, /Owner approvals \/ waivers needed \(RIDOT\), Type: \w+/); assert.match(rp, /OWNER APPROVALS \/ WAIVERS NEEDED \(RIDOT\)/i); { const rt = await p.evaluate(() => { const t = document.getElementById('out').textContent, i = t.search(/Every place this design does not meet a RIDOT/); return t.slice(Math.max(0, i - 3000), i); }); assert.match(rt, /FAIL\s*Shear & stiffeners: TS8 Owner: stiffener and connection plate details/); } assert.match(rp, /RIDOT BDM 9\.4\.1\.4/);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#out .katex-error').length), 0);
  ok('Report: the Summary section\'s owner geometry warnings, the rule table and the steps');
  assert.deepEqual(errs, []);
  console.log(`\n${n} passed`);
} finally { await b.close(); }
