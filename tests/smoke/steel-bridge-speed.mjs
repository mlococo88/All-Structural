#!/usr/bin/env node
// Browser smoke test of SPD (2026-12-04, speed only; apps/steel-bridge ui/summary.js recell, report/builders.js opt.cells, engine/analysis.js
// MLS / MLD): the left check summary's values after Run all and after the auto-refresh of an input change equal a fresh computation done
// the way of before SPD, on the default new project (two girder types on five lines, so a type has several lines):
//   reference = for every unit (a girder type on one of its lines) every module run again (report/summary.js run) with the memos of the
//   analysis off (SBDAnalysis.mlCache.off, saCache.off), the cells made from the full report model (report/builders.js model without
//   opt.cells), the analyses run again (report/data.js cache cleared), merged per type (report/summary.js merge): the whole Summary state list (every cell, warning, governing row, line), JSON
//   with -0 / NaN / ±Infinity kept apart. Changes: (a) a stiffener weld size, (b) the stud count, (c) a bottom flange thickness.
//   Prints the time from each change to the column being current. 0 console errors.
//   node tests/smoke/steel-bridge-speed.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t00 = Date.now();
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1440, vh: 1000 });
const done = () => p.waitForFunction(() => { const s = window.SBDSummaryUI.state(); return !s.busy && s.list.length && s.list.every(G => G && Object.values(G.cells).every(q => q.st !== 'notrun')) && !/Inputs changed|updating…/.test(document.getElementById('sbDashCol').innerText); }, null, { timeout: 1200000, polling: 50 });
const J = `(v => JSON.stringify(v, (k, x) => typeof x === 'number' && (!isFinite(x) || Object.is(x, -0)) ? '#' + (Object.is(x, -0) ? '-0' : String(x)) : x))`;
const mine = () => p.evaluate(`${J}(window.SBDSummaryUI.state().list)`);
// the reference: every unit's modules again, memos off, full report model; merged per type (as ui/summary.js recell)
const ref = () => p.evaluate(`(() => { const SM = window.SBDSummary, RB = window.SBDReportBuild, AN = window.SBDAnalysis, P = JSON.parse(window.SBDSummaryUI.state().pk);
  const m0 = RB.model; RB.model = (B, o) => { const q = { ...(o || {}) }; delete q.cells; return m0(B, q); }; AN.mlCache.off = true; AN.saCache.off = true; window.SBDReportData.cache.clear();   // the analyses run again too
  try { const U = SM.units(P), cl = U.map(u => { const parts = {}; SM.MODS.forEach(m => { parts[m.k] = SM.run(u.P, u.gi, m.k); }); return SM.cells(u.P, u.gi, parts); });
    return ${J}(P.girders.map((g, gi) => SM.merge(P, gi, U.filter(u => u.gi === gi).map(u => ({ j: u.j, G: cl[u.u] }))))); }
  finally { RB.model = m0; AN.mlCache.off = false; AN.saCache.off = false; } })()`);
const setPath = (pth, v) => p.evaluate(([pth, v]) => { const e = document.querySelector(`[data-path="${pth}"]`); const old = e.value; e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); return old; }, [pth, v]);
try {
  await p.waitForSelector('#sbDashCol .sdChip', { timeout: 60000 });
  const info = await p.evaluate(() => { const U = window.SBDSummary.units(window.SBDModel.newProject()); return { types: U.map(u => u.gi).join(','), n: U.length }; });
  assert.ok(info.n > 2 && new Set(info.types.split(',')).size === 2, 'the new project: two types on several lines ' + JSON.stringify(info));
  let t = Date.now(); await p.click('#sbDashRun'); await done(); const tRun = Date.now() - t;
  const a0 = await mine(), r0 = await ref();
  assert.equal(a0, r0, 'Run all: the Summary = the reference');
  console.log(`  ok   Run all (${(tRun / 1000).toFixed(1)} s): the Summary of ${info.n} units (${a0.length} chars) = the reference (memos off, full report model)`);
  for (const [label, pth, v] of [['(a) stiffener weld', 'stiffeners.transverse.types.A.w', '0.3125'], ['(b) studs per row', 'studs.st', '5'], ['(c) G1 segment 1 bottom flange', 'girders.0.segments.0.botT', '1.25']]) {
    t = Date.now(); const old = await setPath(pth, v);
    await p.waitForFunction(() => /Inputs changed|updating…/.test(document.getElementById('sbDashCol').innerText) || window.SBDSummaryUI.state().busy, null, { timeout: 5000 });
    await done(); const ms = Date.now() - t;
    const a = await mine(), r = await ref();
    assert.equal(a, r, `${label}: the auto-refresh = the reference`);
    console.log(`  ok   ${label} ${old} → ${v}: change to current ${(ms / 1000).toFixed(1)} s (incl. the 1 s wait for quiet); the Summary = the reference`);
  }
  assert.deepEqual(errs, [], 'console errors');
  console.log(`steel-bridge-speed: all passed, 0 console errors (${((Date.now() - t00) / 1000).toFixed(0)} s)`);
} finally { await b.close(); }
