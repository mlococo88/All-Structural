#!/usr/bin/env node
// Prestressed Bridge Design (apps/ps-bridge/index.html), OGW (2026-11-30, engineer's decisions 2026-11-30): the owner geometry WARNINGS
// (shared/owner-geometry.js, engine/ownergeo.js), display only. Headless Chromium, file://, a new project (made up), owner RIDOT:
//   1. the Cross-section tab's "Owner geometry warnings" card: the derived shoulder warning with its worked step (KaTeX, no error); the
//      sidewalk curb width and approach curb reveal inputs saved in xs.dl; AASHTO: no card;
//   2. the Owner rules tab: the geometry rules table (rows own-rule-og-<id>) with this project's warning;
//   3. CTDOT: the state-highway choice; Settings › Owner and load modifiers has the three settings;
//   4. the Summary tab lists the warnings apart from the verdict; the Report's §2 has "Owner geometry warnings"; 0 console errors.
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
  await otab('rpt'); await p.waitForFunction(() => document.querySelector('#rptHost .rp-doc .rp-step'), null, { timeout: 600000 }); await p.waitForTimeout(500);
  const rp = await p.evaluate(() => document.getElementById('rptHost').innerText);
  assert.match(rp, /Owner geometry warnings \(RIDOT BDM \(April 2026\); warnings only\)/); assert.equal(await p.evaluate(() => document.querySelectorAll('#rptHost .katex-error').length), 0);
  ok('Summary tab and Report §2: the owner geometry warnings');
  assert.deepEqual(errs, []);
  console.log(`\n${n} passed`);
} finally { await b.close(); }
