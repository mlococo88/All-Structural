#!/usr/bin/env node
// Browser smoke test of the per-group "Auto-update" boxes (GAU, 2026-12-04; ui/summary.js GAU, ui/dash.js, index.html gaTab), headless
// Chromium (tests/lib.mjs openPage), apps/steel-bridge/index.html, the one-girder built-in project (sbd-seed.mjs):
//   1. Every box on (nothing stored): Run all; the values are recorded (the all-on run).
//   2. The Welds box off on its chip: kept in sbd2.grpAuto_v1 as {"wd":0}. An input change (web depth D): the auto-refresh runs every
//      other module and never the Welds module (module calls counted); the Welds chip reads OUT OF DATE with Update now (no value), the
//      verdict reads NOT UPDATED (or FAIL / REVIEW of the current groups), never PASS; the status names Welds; the Summary tab shows the
//      cells OUT OF DATE, the NOT UPDATED badge, "Not updated" with Update now, and its boxes. The Welds tab is not run by itself: its
//      banner reads OUT OF DATE, its button "Update now", no results.
//   3. Update now (the chip): the Welds module runs once for this state (only it); the chip shows its value, the verdict is as with
//      every box on for this state (Run all on the same state equal), and the Welds tab, opened, runs itself.
//   4. A reload keeps the box off. On again, D back: the values equal the all-on run of step 1 (no computed value changes).
//   0 console errors.
//   node tests/smoke/steel-bridge-grp-auto.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const t0 = Date.now();
const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const { b, p, errs } = await openPage(FILE, { vw: 1440, vh: 1000, ls: { ...SBD_SEED } });
const D0 = '[data-path="girders.0.segments.0.D"]';
const cells = () => p.evaluate(() => JSON.stringify(window.SBDSummaryUI.state().list.map(G => Object.fromEntries(Object.entries(G.cells).map(([k, q]) => [k, { r: q.r, rf: q.rf, st: q.st, check: q.check, loc: q.loc, step: q.step, ln: q.ln }])))));
const dashTxt = () => p.evaluate(() => document.getElementById('sbDashCol').innerText);
const chipTxt = g => p.evaluate(g => (document.querySelector(`#sbDashCol .sdChip[data-sdgrp="${g}"]`) || {}).innerText || '', g);
const allRun = () => p.waitForFunction(() => { const s = window.SBDSummaryUI.state(); return !s.busy && s.list.length && s.list.every(G => G && Object.values(G.cells).every(q => q.st !== 'notrun')); }, null, { timeout: 600000, polling: 250 });
async function setD(v) { await p.click('#inTabs [data-itab="gird"]'); await p.fill(D0, String(v)); await p.$eval(D0, e => e.blur()); }
const calls = () => p.evaluate(() => window.__calls.slice());
try {
  await p.waitForSelector('#sbDashCol .sdChip');
  assert.equal(await p.evaluate(() => localStorage.getItem('sbd2.grpAuto_v1')), null, 'nothing stored by default');
  assert.equal(await p.$$eval('#sbDashCol [data-sdga]', a => a.every(e => e.checked)), true, 'every box on by default');
  // 1
  await p.click('#sbDashRun'); await allRun();
  const A = await cells();
  const D = await p.$eval(D0, e => +e.value);
  console.log('  ok   every box on by default (nothing stored); Run all recorded');
  // 2
  await p.evaluate(() => { window.__calls = []; const S = window.SBDSummary, r0 = S.run; S.run = function (P, gi, k) { window.__calls.push(k); return r0.apply(this, arguments); }; });
  await p.uncheck('#sbDashCol .sdChip[data-sdgrp="Welds"] [data-sdga="wd"]');
  assert.equal(await p.evaluate(() => localStorage.getItem('sbd2.grpAuto_v1')), '{"wd":0}');
  await setD(D + 2);
  await p.waitForFunction(() => window.SBDSummaryUI.state().busy, null, { timeout: 70000, polling: 50 });
  await p.waitForFunction(() => { const s = window.SBDSummaryUI.state(); return !s.busy && s.list.length && s.list.every(G => G && Object.entries(G.cells).every(([k, q]) => k === 'wd' || q.st !== 'notrun')); }, null, { timeout: 600000, polling: 250 });
  await p.waitForTimeout(1500);
  const c1 = await calls();
  assert.ok(c1.length >= 7 && !c1.includes('wd'), 'the Welds module is not run: ' + c1.join(','));
  assert.equal(await p.evaluate(() => window.SBDSummaryUI.state().list[0].cells.wd.st), 'notrun');
  const wTxt = await chipTxt('Welds');
  assert.match(wTxt, /OUT OF DATE/); assert.match(wTxt, /Update now/); assert.doesNotMatch(wTxt, /PASS|FAIL|\d\.\d{3}/, 'no value on the chip');
  const dt = await dashTxt();
  const vd = await p.$eval('#sbDashCol .sdVerd b', e => e.textContent); assert.notEqual(vd, 'PASS', 'the verdict is not PASS');
  assert.match(dt, /NOT UPDATED|FAIL|REVIEW/); assert.match(dt, /Not updated \(Auto-update off\): Welds/);
  // the Summary tab
  await p.click('#tabBar [data-otab="sum"]');
  await p.waitForSelector('#sum-off');
  const sm = await p.evaluate(() => ({ badge: document.querySelector('.sum-badge').textContent, off: document.getElementById('sum-off').innerText, cell: document.querySelector('#sum-table a[data-sumgo="0|wd"]').textContent,
    cls: document.querySelector('#sum-table a[data-sumgo="0|wd"]').closest('td').className, box: document.querySelector('#sum-ga [data-sumga="wd"]').checked, boxF: document.querySelector('#sum-ga [data-sumga="flex"]').checked }));
  assert.ok(sm.badge !== 'PASS' && sm.badge !== 'INCOMPLETE', sm.badge); assert.match(sm.off, /Welds/); assert.equal(sm.cell, 'OUT OF DATE'); assert.match(sm.cls, /s-off/); assert.equal(sm.box, false); assert.equal(sm.boxF, true);
  // the Welds tab: not run by itself
  await p.click('#tabBar [data-otab="wt"]');
  await p.waitForTimeout(2500);
  const wt = await p.evaluate(() => { const st = document.querySelector('#out .alert.stale'); return { vis: !!st && !st.hidden, txt: st ? st.innerText : '', btn: (document.getElementById('wt_calc') || {}).textContent, spin: !!document.querySelector('#autoMsg .spin') }; });
  assert.ok(wt.vis, 'the Welds tab shows its results out of date'); assert.match(wt.txt, /OUT OF DATE: Auto-update is off for Welds/); assert.equal(wt.btn, 'Update now'); assert.equal(wt.spin, false);
  assert.ok(!(await calls()).includes('wd'));
  console.log(`  ok   Welds off ({"wd":0}): an input change ran ${c1.length} modules, never Welds; chip OUT OF DATE + Update now, verdict "${sm.badge}" (not PASS), Summary cells OUT OF DATE; the Welds tab not run (banner OUT OF DATE, "Update now")`);
  // 3: Update now from the chip
  await p.evaluate(() => { window.__calls.length = 0; });
  await p.click('#sbDashCol .sdChip[data-sdgrp="Welds"] [data-sdupd="wd"]');
  await allRun();
  await p.waitForFunction(() => { const st = document.querySelector('#out .alert.stale'); return document.getElementById('wt_calc') && st && st.hidden; }, null, { timeout: 120000, polling: 100 });   // the open Welds tab runs itself
  const c2 = await calls();
  assert.deepEqual([...new Set(c2)], ['wd'], 'only the Welds module: ' + c2.join(','));
  assert.doesNotMatch(await chipTxt('Welds'), /OUT OF DATE/);
  assert.notEqual(await p.$eval('#sbDashCol .sdVerd b', e => e.textContent), 'NOT UPDATED'); assert.equal(await p.$('#sbDashOff'), null);
  const B1 = await cells();
  console.log('  ok   Update now: the Welds module alone ran for this state; the chip and the verdict current; the open Welds tab ran itself');
  // 4: reload keeps the box off; on again and D back: the all-on values
  await p.reload(); await p.waitForSelector('#sbDashCol .sdChip');
  assert.equal(await p.$eval('#sbDashCol [data-sdga="wd"]', e => e.checked), false, 'kept off after a reload');
  await p.click('#sbDashRun'); await allRun();
  assert.equal(await cells(), B1, 'Run all on the same state = the values after Update now');
  await p.check('#sbDashCol [data-sdga="wd"]');
  assert.equal(await p.evaluate(() => localStorage.getItem('sbd2.grpAuto_v1')), null, 'every box on: the key removed');
  await setD(D);
  await p.waitForFunction(() => window.SBDSummaryUI.state().busy, null, { timeout: 70000, polling: 50 });
  await allRun();
  assert.equal(await cells(), A, 'every box on: the values of the all-on run');
  console.log('  ok   a reload keeps the box off; Run all = the values after Update now; on again with D back: equal to the all-on run');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`steel-bridge-grp-auto: all passed, 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} finally { await b.close(); }
