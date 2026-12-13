#!/usr/bin/env node
// Bridge Substructure Loading: the Drawings tab's sheet index beside the preview (SLDWIDX, 2026-12-13; Steel Bridge DWIDX, engineer
// 2026-12-10). Layout only.
//   1. 1440 px: the Sheets card left of the preview card, tops aligned, about a third / two thirds of the panel's width; the thumbnail list
//      scrolls inside the card (no taller than the preview's height + 40 px); picking a sheet from the scrolled list previews it and keeps
//      the list's scroll position; no sideways scroll; 0 console errors.
//   2. 390 px: stacked as before (the preview card above the Sheets card, full width, the list not clipped); no sideways scroll.
//   node tests/smoke/bsl-drawings-index.mjs
import assert from 'assert/strict';
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'Bridge Substructure Loading.html');
let fails = 0;
const ok = async (m, f) => { try { await f(); console.log('  ok   ' + m); } catch (e) { fails++; console.log('  FAIL ' + m + ': ' + String(e && e.message).slice(0, 600)); } };
const open = async vw => { const o = await openPage(FILE, { vw, vh: 900 }), p = o.p;
  await p.waitForFunction(() => typeof MODEL !== 'undefined' && MODEL && MODEL.G); await p.waitForTimeout(300);
  await p.click('#tab-bar .tab-btn[data-tab="drawings"]'); await p.waitForSelector('#tab-drawings .sldw-box svg', { timeout: 30000 }); return o; };
const geo = () => { const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
  const g = document.querySelector('.sldw-ix .sldw-grid');
  return { ix: r('.sldw-ix'), pv: r('.sldw-pv'), box: r('.sldw-box'), wrap: r('.sldw-wrap'), sh: g.scrollHeight, ch: g.clientHeight, st: g.scrollTop,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; };

console.log('1. 1440 px: side by side');
{ const o = await open(1440), p = o.p, a = await p.evaluate(geo);
  await ok(`the Sheets card (${a.ix.w.toFixed(0)} px) left of the preview (${a.pv.w.toFixed(0)} px), tops aligned, 1/3 : 2/3`, () => {
    assert.ok(a.ix.x + a.ix.w <= a.pv.x + 1, JSON.stringify(a)); assert.ok(Math.abs(a.ix.y - a.pv.y) < 1, 'tops');
    const r = a.ix.w / (a.ix.w + a.pv.w); assert.ok(r > 0.3 && r < 0.36, 'ratio ' + r.toFixed(3)); });
  await ok(`the thumbnail list scrolls inside the card (${a.ch} of ${a.sh} px shown; preview box ${a.box.h.toFixed(0)} px)`, () => {
    assert.ok(a.sh > a.ch + 50, 'scrolls'); assert.ok(a.ch <= a.box.h + 40 + 6, 'no taller than the preview + 40 px'); });
  await p.evaluate(() => { document.querySelector('.sldw-ix .sldw-grid').scrollTop = 900; });
  const st0 = await p.evaluate(() => document.querySelector('.sldw-ix .sldw-grid').scrollTop);
  const id = await p.evaluate(() => { const g = document.querySelector('.sldw-ix .sldw-grid'), gb = g.getBoundingClientRect(); const t = [...g.querySelectorAll('.sldw-th')].find(e => { const b = e.getBoundingClientRect(); return b.top >= gb.top && b.bottom <= gb.bottom && !e.classList.contains('on'); }); return t && t.dataset.sldw; });
  await p.click(`.sldw-th[data-sldw="${id}"] img`); await p.waitForTimeout(400);
  const b = await p.evaluate(() => ({ cur: SLDW.cur, on: document.querySelector('.sldw-th.on').dataset.sldw, st: document.querySelector('.sldw-ix .sldw-grid').scrollTop, head: document.querySelector('.sldw-pv h2').textContent }));
  await ok(`a click on sheet "${id}" in the scrolled list previews it (${b.head}) and keeps the list at ${b.st} px (was ${st0})`, () => {
    assert.ok(id && b.cur === id && b.on === id, JSON.stringify(b)); assert.ok(Math.abs(b.st - st0) <= 1, 'scroll kept'); });
  await ok(`no sideways scroll (${a.sw} <= ${a.cw}); console errors: 0`, () => { assert.ok(a.sw <= a.cw); assert.deepEqual(o.errs, []); });
  await o.b.close(); }

console.log('2. 390 px: stacked');
{ const o = await open(390), p = o.p, a = await p.evaluate(geo);
  await ok('the preview card above the Sheets card, both full width, the list not clipped', () => {
    assert.ok(a.pv.y + a.pv.h <= a.ix.y + 1, JSON.stringify(a)); assert.ok(Math.abs(a.pv.w - a.ix.w) < 1 && Math.abs(a.pv.x - a.ix.x) < 1, 'full width');
    assert.ok(a.sh <= a.ch + 1, 'not clipped'); });
  await ok(`no sideways scroll (${a.sw} <= ${a.cw}); console errors: 0`, () => { assert.ok(a.sw <= a.cw); assert.deepEqual(o.errs, []); });
  await o.b.close(); }
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
