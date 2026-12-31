#!/usr/bin/env node
// Pile Designer (apps/pile-designer), PDSP (2026-12-31): what the page no longer does at every input change, and that nothing is missing when it is needed.
//   1. micropile: no hidden print report and no chart drawn on a hidden tab; a chart is drawn when its tab is shown, again after an input change, and
//      one that changed while hidden shows the new values when its tab is back; the Report has its input tables and its charts as images;
//   2. Ctrl+P (beforeprint) from the Summary prints the whole Report, and the page is as before afterwards; the same text as the Report tab prints;
//   3. pile group: three.js is loaded when the 3D view opens, drawn once (no loop), again on a drag, the angle kept when an input changes; blocked: a message;
//   4. integral pile: an input that does not enter the nonlinear solve does not solve again; its pushover curve is there.
//   node tests/smoke/pile-speed.mjs
import assert from 'assert/strict';
import { openPile } from './pile-group-uplift.mjs';
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const type = (p, sel, v) => p.evaluate(([s, x]) => { const i = document.querySelector(s); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, String(x)); i.dispatchEvent(new Event('input', { bubbles: true })); }, [sel, v]);
const V = 'input[aria-label="Case 1 lateral load, kip"]';

let o = await openPile(null), p = o.p;
try {
  const drawn = () => p.evaluate(() => [...document.querySelectorAll('.js-plotly-plot')].filter(d => d.offsetParent).length), hid = () => p.evaluate(() => [...document.querySelectorAll('.js-plotly-plot')].filter(d => !d.offsetParent).length), hold = () => p.evaluate(() => !!document.querySelector('.print-only'));
  assert.equal(await hold(), false); assert.equal(await hid(), 0); assert.ok(await p.evaluate(() => document.querySelectorAll('*').length) < 6000); ok('Summary: no print report on the page, no chart drawn on a hidden tab');
  await o.tab('latgfx'); const k = await drawn(); assert.ok(k > 0, 'charts on Lateral graphs');
  const peak = () => p.evaluate(() => { const d = [...document.querySelectorAll('.js-plotly-plot')].filter(x => x.offsetParent && x.data && x.data.length); return JSON.stringify(d.map(x => x.data.map(t => (t.x || []).length ? Math.max(...t.x.filter(Number.isFinite).map(Math.abs)) : 0))); });
  const p0 = await peak(); await type(p, V, 7); await p.waitForTimeout(900); const p1 = await peak(); assert.notEqual(p1, p0); ok(`Lateral graphs: ${k} charts drawn when shown, and again after an input change`);
  await o.tab('summary'); await type(p, V, 5); await p.waitForTimeout(900); await o.tab('latgfx'); await p.waitForTimeout(500); const p2 = await peak(); assert.notEqual(p2, p1); ok('an input changed on another tab: the charts have the new values when shown');
  await type(p, V, 7); await p.waitForTimeout(700); assert.equal(await peak(), p1); await o.tab('summary');
  await p.evaluate(() => window.dispatchEvent(new Event('beforeprint'))); const pr = await p.evaluate(() => (document.querySelector('#pd-report-tab .rp-doc') || {}).textContent || ''); assert.ok(pr.length > 30000 && /Load cases/i.test(pr), 'printed from the Summary: ' + pr.length);
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await p.waitForTimeout(300); assert.equal(await hold(), false); assert.equal(await p.evaluate(() => document.querySelector('.app-shell .main-col').getAttribute('data-otab-active')), 'summary'); ok(`Ctrl+P from the Summary: the whole Report (${pr.length} characters), then the Summary again`);
  const r = await o.report(); assert.equal(r.bad, 0); assert.equal(await hold(), true);
  const q = await p.evaluate(() => { const c = document.querySelector('#pd-report-tab .rp-doc').cloneNode(true); const im = [...c.querySelectorAll('img')].map(x => +(decodeURIComponent(x.src).match(/ height="(\d+)"/) || [])[1]); return { im, h: [...document.querySelectorAll('.print-only .js-plotly-plot')].map(d => parseFloat(d.style.height)) }; });
  assert.ok(q.im.length > 0); assert.deepEqual(q.im, q.h); assert.ok(r.t.length >= pr.length); ok(`Report tab: ${q.im.length} charts, each at its own height (${q.im.join(', ')} px)`);
  assert.deepEqual(o.errs, []);
} finally { await o.b.close(); }

const G = { pileType: 'micropile', pdaRev: 11, groupEnable: true, groupNrows: 2, groupNcols: 2, groupSpacingIn: 48, groupPushAuto: true, loadPoints: [{ id: 1, name: 'L', x: 2, y: 2, z: 0 }], groupCases: [{ id: 1, name: 'S1', type: 'strength', mags: { 1: { P: 200, Vx: 0, Vy: 0, Mx: 0, My: 100 } } }] };
for (const blocked of [false, true]) {
  o = await openPile(G); p = o.p;
  try {
    assert.equal(await p.evaluate(() => typeof window.THREE), 'undefined'); if (blocked) await p.route(/three\.min\.js/, r => r.abort());
    await p.evaluate(() => { [...document.querySelectorAll('.rail-tab')].find(b => /Loads/.test(b.textContent)).click(); }); await p.waitForTimeout(400);
    await p.evaluate(() => { window.__frames = 0; const R = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => R(t => { window.__frames++; f(t); }); });
    const open = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => /Show 3D view/.test(x.textContent)); if (b[0]) b[0].click(); return b.length; }); assert.ok(open > 0, 'the button "Show 3D view"'); await p.waitForTimeout(2000);
    if (blocked) { assert.match(await o.all(), /The 3D view needs three\.js \(internet access\) and WebGL\./); ok('three.js blocked: the message, no error on the page'); assert.ok(o.errs.every(e => /ERR_FAILED|Failed to load/.test(e)), o.errs.join()); continue; }
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('canvas')].some(c => c.offsetParent)), 'a canvas'); assert.equal(await p.evaluate(() => typeof window.THREE), 'object');
    await p.evaluate(() => { window.__frames = 0; }); await p.waitForTimeout(1000); assert.ok(await p.evaluate(() => window.__frames) < 10, 'no drawing loop'); ok('3D view: three.js loaded when it opens, no drawing loop');
    const c = p.locator('canvas:visible').last(); await c.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); const bb = await c.boundingBox(), shot = async () => (await c.screenshot()).toString('base64'), s0 = await shot();
    await p.mouse.move(bb.x + 60, bb.y + 60); await p.mouse.down(); await p.mouse.move(bb.x + 160, bb.y + 90, { steps: 4 }); await p.mouse.up(); await p.mouse.move(5, 5); await p.waitForTimeout(300); const s1 = await shot(); assert.notEqual(s1, s0);
    await p.evaluate(() => window.__pdSetOutTab('group')); await p.waitForTimeout(300); const s2 = await shot(); assert.equal(s2, s1);
    await type(p, 'input[aria-label="Case 1 lateral load, kip"]', 3); await p.waitForTimeout(900); assert.equal(await shot(), s1); ok('a drag turns it; the angle is kept when an input changes');
    assert.deepEqual(o.errs, []);
  } finally { await o.b.close(); }
}

o = await openPile({ pileType: 'iab', pdaRev: 11, iabTier2: true, iabDL: 60, iabLL: 40, iabDeltaSource: 'direct', iabDeltaT: 0.5 }); p = o.p;
try {
  await p.evaluate(() => { window.__solves = 0; const f = window.iabNonlinearSolveRun; window.iabNonlinearSolveRun = q => { window.__solves++; return f(q); }; });
  const set = async (key, v) => { await p.evaluate(([k, x]) => { const i = [...document.querySelectorAll('aside.input-rail input[type=number]')].find(e => new RegExp(k).test((e.closest('div') || e).parentElement.textContent)); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, String(x)); i.dispatchEvent(new Event('input', { bubbles: true })); }, [key, v]); await p.waitForTimeout(700); };
  const cnt = () => p.evaluate(() => [window.__solves, window.__all]);
  await p.evaluate(() => { window.__all = 0; const f = window.computeAll; window.computeAll = (...a) => { window.__all++; return f(...a); }; });
  await set('Dead load DL', 101); const [a, c0] = await cnt(); assert.ok(a >= 1 && c0 >= 1, 'the dead load enters the solve (axial thrust)');
  await set('Dead load DL', 60); const [b, c1] = await cnt(); assert.ok(c1 > c0); assert.equal(b, a, 'back to the first dead load: its result was kept');
  await p.evaluate(() => { const i = document.querySelector('#pdPrjBlock input[type=text]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Speed test'); i.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(600);
  assert.equal((await cnt())[0], a); ok('integral pile: solved again for a load, not for a value it had before nor for the project name');
  await o.tab('tier2'); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(q => /^Expand all$/.test(q.textContent.trim())); if (b) b.click(); }); await p.waitForTimeout(1500);
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('.js-plotly-plot')].filter(d => d.offsetParent).length) > 0); const r = await o.report(); assert.equal(r.bad, 0); assert.deepEqual(o.errs, []); ok('its graphs and its Report');
} finally { await o.b.close(); }
console.log(`${n} checks passed`);
