#!/usr/bin/env node
// Browser smoke test of SKOFF (engineer's request 2026-12-01) in apps/steel-bridge/index.html (headless Chromium, tests/lib.mjs openPage):
// the project setting "Flange lateral bending from skew (C6.10.1 estimate)" (framing.flSkOn; absent = on) and its warning.
// A made-up project: the built-in one, every support skewed 28°, normal cross-frames staggered (discontinuous over the whole span).
//   1. on (default): nothing saved; no warning on the Flexure tab; the f_ℓ input note says blank or 0 means "from skew";
//   2. Settings › Detailing standards: switched off: framing.flSkOn = 'no' saved; the row is hidden on the Framing & bracing tab;
//   3. Flexure tab: a WARNING with the estimate at each girder (10.00 ksi at G2, G3 and G4; 2.00 ksi at G1 and G5); the input note and
//      placeholder say the estimate is off; its link opens Settings at the row, the other the Cross-frames tab (row cf-flsk-off, step flsk.off);
//   4. Constructibility and Summary tabs: the warning; the Report: the warning text and a link that opens Settings;
//   5. back on: the field removed from the saved project. 0 console errors.
//   node tests/smoke/steel-bridge-skew-fl.mjs [--shots <dir>]
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_DEFAULT, SBD_SUBALL } from './sbd-seed.mjs';

const av = process.argv.slice(2), shots = av.includes('--shots') ? av[av.indexOf('--shots') + 1] : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const FILE = path.join(REPO, 'apps/steel-bridge/index.html'), t0 = Date.now();
const P0 = JSON.parse(JSON.stringify(SBD_DEFAULT)); P0.xs.skews = P0.xs.skews.map(() => 28); P0.framing.arrange = 'staggered';
assert.equal(P0.framing.flSkOn, undefined);
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current')).framing);
const otab = async (p, k) => { await p.click(`#tabBar [data-otab="${k}"]`); };
const TXT = 'excluded by setting; the estimate would be 10.00 ksi unfactored at G2, G3 and G4; 2.00 ksi unfactored at G1 and G5.';
const S = '[id="sbs-i_framing.flSkOn"]';

const { b, p, errs } = await openPage(FILE, { vw: 1440, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(P0, null, 2) } });
try {
  await p.waitForSelector('#inTabs [data-itab="framing"]'); await p.waitForTimeout(1000);
  // 1. on
  await otab(p, 'flex'); await p.waitForSelector('#fx_fl', { timeout: 120000 });
  assert.equal(await p.$('#fx-skoff'), null, 'on: no warning');
  assert.match(await p.$eval('label[for="fx_fl"]', l => l.textContent), /blank or 0: from skew, C6\.10\.1/);
  assert.match(await p.$eval('#fx_fl', i => i.placeholder), /\(skew\)$/);
  assert.equal((await saved(p)).flSkOn, undefined, 'nothing saved');
  // 2. off in Settings
  await p.click('#sbGear'); await p.click('[data-sbsg="det"]'); await p.waitForSelector(S);
  assert.equal(await p.$eval(S, s => s.value), 'yes', 'shown as on');
  assert.deepEqual(await p.$eval(S, s => [...s.options].map(o => o.value)), ['yes', 'no']);
  await p.selectOption(S, 'no'); await p.waitForTimeout(300); await p.click('#sbSetSave');
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('sbd2.project.current')).framing || {}).flSkOn === 'no', null, { timeout: 60000 });
  await p.click('#inTabs [data-itab="framing"]'); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => { const e = document.querySelector('#inPanes [id="i_framing.flSkOn"]'); return !!e && e.offsetParent !== null; }), false, 'moved to Settings (hidden on its tab)');
  // 3. Flexure tab
  await otab(p, 'flex'); await p.waitForSelector('#fx-skoff', { timeout: 120000 });
  const w = await p.$eval('#fx-skoff', e => ({ cls: e.className, t: e.textContent, set: !!e.querySelector('a[data-sbset="framing.flSkOn"]'), cf: !!e.querySelector('a[data-gotab="cf"]') }));
  assert.equal(w.cls, 'alert', 'a warning (amber), not an error'); assert.match(w.t, /^WARNING/); assert.ok(w.t.includes(TXT), w.t); assert.ok(w.set && w.cf, 'links to the setting and the Cross-frames tab');
  assert.match(await p.$eval('label[for="fx_fl"]', l => l.textContent), /blank or 0: none, the C6\.10\.1 skew estimate is off in Settings/);
  assert.equal(await p.$eval('#fx_fl', i => i.placeholder), '0 (off)');
  if (shots) { await p.$eval('#fx-skoff', n => n.scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(shots, 'skoff-flexure.png') }); }
  await p.click('#fx-skoff a[data-sbset]'); await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => window.SBDSettings.isOpen()), 'the link opens Settings');
  assert.equal(await p.$eval(S, s => s.value), 'no'); await p.click('#sbSetSave'); await p.waitForTimeout(300);
  await p.click('#fx-skoff a[data-gotab="cf"]');
  await p.waitForSelector('#cf-flsk-off', { timeout: 120000 }); assert.ok(await p.$('[id="st-flsk.off"]'), 'the step flsk.off on the Cross-frames tab');
  assert.match(await p.$eval('#cf-flsk-off', e => e.textContent), /excluded by the project setting/);
  // 4. Constructibility, Summary, Report
  await otab(p, 'cn'); await p.waitForSelector('#cn-skoff', { timeout: 120000 });
  assert.ok((await p.$eval('#cn-skoff', e => e.textContent)).includes(TXT));
  await otab(p, 'sum'); await p.waitForSelector('#sum-skoff', { timeout: 120000 });
  const sw = await p.$eval('#sum-skoff', e => ({ cls: e.className, t: e.textContent, cf: !!e.querySelector('a[data-sumtab="cf"]') }));
  assert.equal(sw.cls, 'alert'); assert.ok(sw.t.includes(TXT)); assert.ok(sw.cf, 'Summary: link to the Cross-frames tab');
  if (shots) { await p.$eval('#sum-skoff', n => n.scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(shots, 'skoff-summary.png') }); }
  await otab(p, 'rpt'); await p.click('#rp_build'); await p.waitForSelector('.rp-doc a[data-rpgoto="set:framing.flSkOn"]', { timeout: 480000 });
  assert.ok(await p.evaluate(t => document.querySelector('.rp-doc').textContent.includes(t), TXT), 'the Report says it');
  await p.click('.rp-doc a[data-rpgoto="set:framing.flSkOn"]'); await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => window.SBDSettings.isOpen()), 'the Report link opens Settings');
  // 5. back on: the field removed
  await p.selectOption(S, 'yes'); await p.waitForTimeout(300); await p.click('#sbSetSave');
  await p.waitForFunction(() => !('flSkOn' in (JSON.parse(localStorage.getItem('sbd2.project.current')).framing || {})), null, { timeout: 60000 });
  await otab(p, 'flex'); await p.waitForSelector('#fx_fl', { timeout: 120000 }); assert.equal(await p.$('#fx-skoff'), null, 'on again: no warning');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok   steel-bridge-skew-fl: setting saved only when off, warning on Flexure / Constructibility / Summary / Report with links, Cross-frames row; 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) { console.log('FAIL steel-bridge-skew-fl\n' + ((e && e.stack) || e) + '\nconsole: ' + errs.join(' | ')); process.exitCode = 1; }
finally { await b.close(); }
