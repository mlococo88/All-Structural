#!/usr/bin/env node
// SUBT-PS (2026-12-22): the sub-tabs of the PS Bridge output tabs (shared/subtabs.js; apps/ps-bridge/index.html anchor SUBT-PS), headless
// Chromium, a 90-110 ft continuous BT-72 bridge, display only:
//   1. each listed tab opens on its first sub-tab: only that sub-tab's cards show, every sub-tab has at least one card, "All" hides nothing and
//      the sub-tabs together hold every card; the tabs without sub-tabs (Drawings, Report, Deck, Nomenclature) have no row;
//   2. a simple span: no "At the pier" on Flexure (a sub-tab with nothing in it is not offered);
//   3. the choice is kept across a tab switch and a reload (key psb2.subTab); a § link opens the Worked steps sub-tab at its step;
//   4. a sub-tab holding a failing check has the red dot, also when it is not the open one;
//   5. a graphic shown after a resize while hidden fits the pane; the print shows every card and no buttons; no console errors.
//   node tests/smoke/ps-bridge-subtabs.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), t0 = Date.now();
const mk = async (p, spans) => p.evaluate(sp => { const M = window.PSBModel, P = M.newProject(); P.spans.lengths = sp; P.spans.continuity = sp.length > 1 ? 'composite' : 'simple'; P.base.girder = 'PCI BT-72';
  P.xs.skews = sp.map(() => 0).concat(0); P.xs.nb = 5; P.xs.bays = [8, 8, 8, 8]; window.PSBBridge.fill(P); return JSON.stringify(P); }, spans);
let o = await openPage(FILE, { subTabs: true, timeout: 60000 }); const two = await mk(o.p, [90, 110]), one = await mk(o.p, [100]), KEY = await o.p.evaluate(() => window.PSBModel.KEYS.current); await o.b.close();
const open = (proj, ls) => openPage(FILE, { vw: 1600, vh: 1000, subTabs: true, timeout: 60000, ls: { [KEY]: proj, ...(ls || {}) } });
const tab = async (p, t) => { await p.click(`#tabBar [data-otab="${t}"]`); await p.waitForTimeout(250); };
const row = p => p.evaluate(() => [...document.querySelectorAll('#out > .subTabs button')].map(b => ({ t: b.dataset.subt, on: b.classList.contains('on'), ng: b.classList.contains('ng') })));
const cards = p => p.evaluate(() => [...document.querySelectorAll('#out > section.sec')].filter(c => !c.hidden).map(c => ({ h: c.querySelector(':scope > .secHead').textContent.trim(), id: c.id, vis: c.offsetHeight > 0, off: c.classList.contains('subOff') })));
const sub = (p, lb) => p.click(`#out > .subTabs button[data-subt="${lb}"]`);
o = await open(two); let { b, p, errs } = o;
try {
  for (const t of ['sum', 'sec', 'lds', 'an', 'loss', 'str', 'flex', 'shear', 'end', 'camb', 'rt', 'cost']) {
    await tab(p, t); if (t === 'sum' || t === 'cost') await p.waitForFunction(() => document.querySelectorAll('#out > section.sec').length > 3, null, { timeout: 60000 });
    const r = await row(p); assert.ok(r.length >= 3 && r[r.length - 1].t === 'All' && r[0].on, `${t}: the row, its first open (${JSON.stringify(r)})`);
    const seen = new Set(); for (const q of r.slice(0, -1)) { await sub(p, q.t); const v = (await cards(p)).filter(c => c.vis); assert.ok(v.length, `${t} / ${q.t}: something in it`); v.forEach(c => seen.add(c.h)); }
    await sub(p, 'All'); const a = await cards(p); assert.ok(a.every(c => c.vis && !c.off), `${t}: All hides nothing`); assert.deepEqual(a.filter(c => !seen.has(c.h)).map(c => c.h), [], `${t}: every card is in a sub-tab`);
    await sub(p, r[0].t); }
  for (const t of ['deck', 'nom', 'rpt', 'dwg']) { await tab(p, t); assert.equal((await row(p)).length, 0, `${t}: no sub-tabs`); }
  await tab(p, 'flex'); assert.ok((await row(p)).some(q => q.t === 'At the pier')); await sub(p, 'At the pier');
  await tab(p, 'shear'); await tab(p, 'flex'); assert.equal((await row(p)).find(q => q.on).t, 'At the pier', 'kept across a tab switch');
  // a § link of the open card: the Worked steps sub-tab, its step in view
  const id = await p.evaluate(() => { const a = [...document.querySelectorAll('#out #card-fxpier a.wk')].find(x => !x.dataset.gotab); a.click(); return a.getAttribute('href').slice(1); }); await p.waitForTimeout(400);
  assert.equal((await row(p)).find(q => q.on).t, 'Worked steps', 'the § link opens the Worked steps sub-tab');
  const y = await p.evaluate(i => { const r = document.getElementById(i).getBoundingClientRect(); return [r.top, r.height, innerHeight]; }, id); assert.ok(y[1] > 0 && y[0] >= 0 && y[0] < y[2], `the step ${id} in view (${y})`);
  // the dots = the sub-tabs with a failing mark (All shows none)
  let dots = 0; for (const t of ['str', 'flex', 'shear', 'rt']) { await tab(p, t); await sub(p, 'All'); const r = await row(p); dots += r.filter(q => q.ng).length;
    for (const q of r.slice(0, -1)) { await sub(p, q.t); const f = await p.evaluate(() => [...document.querySelectorAll('#out > section.sec:not(.subOff):not([hidden])')].some(c => c.querySelector('.ngt, tr.ng, b[style*="--fail"], details.sg-ng'))); assert.equal(q.ng, f, `${t} / ${q.t}: dot ${q.ng}, failing mark ${f}`); } }
  assert.ok(dots > 0, 'the unoptimised design has a failing check somewhere');
  // resized while hidden
  await tab(p, 'flex'); await sub(p, 'Results'); await p.setViewportSize({ width: 1250, height: 900 }); await p.waitForTimeout(300); await sub(p, 'Graphics'); await p.waitForTimeout(300);
  const fit = await p.evaluate(() => [...document.querySelectorAll('#out > section.gfxCard:not(.subOff):not([hidden]) .vk-fig svg')].map(s => [Math.round(s.getBoundingClientRect().width), s.closest('.vk-fig').clientWidth])); assert.ok(fit.length && fit.every(([w, c]) => w > 200 && w <= c + 2), `graphics fit (${JSON.stringify(fit)})`);
  await p.emulateMedia({ media: 'print' }); assert.ok((await cards(p)).every(c => c.vis), 'print: every card'); assert.equal(await p.evaluate(() => document.querySelector('#out > .subTabs').offsetHeight), 0); await p.emulateMedia({ media: 'screen' });
  await sub(p, 'At the pier'); const ls = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))); assert.equal(JSON.parse(ls['psb2.subTab']).flex, 'At the pier');
  assert.deepEqual(errs, [], 'console errors'); await b.close();
  ({ b, p, errs } = await open(one, { 'psb2.subTab': ls['psb2.subTab'] })); await tab(p, 'flex');
  const r1 = await row(p); assert.ok(!r1.some(q => q.t === 'At the pier') && r1[0].on, 'a simple span: not offered; the first shown'); assert.deepEqual(errs, []);
  console.log(`ok   ps-bridge-subtabs (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} catch (e) { console.log('FAIL ' + (e && e.stack)); process.exitCode = 1; } finally { await b.close(); }
