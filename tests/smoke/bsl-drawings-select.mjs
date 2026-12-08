#!/usr/bin/env node
// SLSEL (2026-12-08, engineer's request carried from Steel Bridge SBSEL): the Bridge Substructure Loading Drawings tab's sheet selection,
// headless Chromium (tests/lib.mjs openPage), display / export only. Default project, paper B.
//   1. nothing ticked: count 0, Print selected and Download DXF of selected disabled (both bars);
//   2. tick sheets 2, 5 and 6 by their boxes: count 3, the previewed sheet unchanged (a box does not preview); a click on a thumbnail still
//      previews that sheet and keeps the ticks;
//   3. Print selected: SharedDxf.printSheets (stubbed) receives exactly sheets 2, 5, 6 in sheet order, on 17 x 11 pages;
//   4. Download DXF of selected (SharedDxf.download stubbed): a valid DXF named …_substructure_sheets_2_5-6.dxf holding the sheet numbers
//      "2 OF N", "5 OF N", "6 OF N" and no other; the full Download DXF the same text before and after the subset was written;
//   5. the range entry "8-10, 12, x, 99": 8, 9, 10, 12 added, "x" and 99 reported; None clears; All ticks every sheet;
//   6. the ticks survive a paper change (B to D and back, by sheet id) and are not saved (no new localStorage key; P unchanged);
//   7. 0 console errors.
//   node tests/smoke/bsl-drawings-select.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'Bridge Substructure Loading.html');
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
let fails = 0;
const ok = async (m, f) => { try { await f(); console.log('  ok   ' + m); } catch (e) { fails++; console.log('  FAIL ' + m + ': ' + String(e && e.message).slice(0, 800)); } };
const st = () => p.evaluate(() => ({
  n: +document.querySelector('.sldw-cnt').textContent, cur: SLDW.cur,
  ticked: SLDW.B.S.filter(s => document.querySelector(`[data-dsel="${s.id}"]`).checked).map(s => s.n),
  dis: [...document.querySelectorAll('.sldw-psel, .sldw-xsel')].map(x => x.disabled),
  ids: Object.fromEntries(SLDW.B.S.map(s => [s.n, s.id])), titles: Object.fromEntries(SLDW.B.S.map(s => [s.n, s.title])), N: SLDW.B.S.length }));
const box = n => p.evaluate(k => { const s = SLDW.B.S[k - 1]; document.querySelector(`[data-dsel="${s.id}"]`).click(); }, n);
try {
  await p.waitForFunction(() => typeof MODEL !== 'undefined' && MODEL && MODEL.G);
  const P0 = await p.evaluate(() => JSON.stringify(Object.assign({}, P, { ui: undefined }))), ls0 = await p.evaluate(() => Object.keys(localStorage).sort());
  await p.click('#tab-bar .tab-btn[data-tab="drawings"]'); await p.waitForSelector('#tab-drawings .sldw-box svg', { timeout: 30000 });
  await p.selectOption('#sldwPaper', 'B'); await p.waitForSelector('#tab-drawings .sldw-box svg');
  const s0 = await st();
  await ok(`1. nothing ticked: count 0, the four buttons disabled (${s0.N} sheets)`, () => assert.ok(s0.n === 0 && s0.dis.length === 4 && s0.dis.every(Boolean) && s0.N >= 10, JSON.stringify({ n: s0.n, dis: s0.dis })));
  const full0 = await p.evaluate(() => { let t = null; const o = SharedDxf.download; SharedDxf.download = x => { t = x; }; try { document.getElementById('sldwDxf').click(); } finally { SharedDxf.download = o; } return t; });
  await box(2); await box(5); await box(6);
  const s1 = await st();
  await ok('2. ticked 2, 5, 6: count 3, buttons enabled, the preview unchanged', () => { assert.deepEqual(s1.ticked, [2, 5, 6]); assert.ok(s1.n === 3 && s1.dis.every(d => !d) && s1.cur === s0.cur, JSON.stringify(s1)); });
  await p.evaluate(() => document.querySelectorAll('.sldw-th')[3].querySelector('b').click()); await p.waitForTimeout(300);
  const s2 = await st();
  await ok('2. a click on thumbnail 4 previews it; the ticks kept', () => { assert.equal(s2.cur, s0.ids[4]); assert.deepEqual(s2.ticked, [2, 5, 6]); assert.equal(s2.n, 3); });
  const pr = await p.evaluate(() => { const got = []; const o = SharedDxf.printSheets; SharedDxf.printSheets = (l, opt) => { got.push({ titles: l.map(q => q.title), paper: opt.paper }); };
    try { document.querySelectorAll('.sldw-psel').forEach(x => x.click()); } finally { SharedDxf.printSheets = o; } return got; });
  await ok('3. Print selected (both bars): sheets 2, 5, 6 in order on 17 x 11', () => { assert.equal(pr.length, 2); pr.forEach(q => { assert.deepEqual(q.titles, [2, 5, 6].map(k => s0.titles[k])); assert.deepEqual(q.paper, [17, 11]); }); });
  const dx = await p.evaluate(() => { const got = []; const o = SharedDxf.download; SharedDxf.download = (t, f) => got.push({ t, f });
    try { document.querySelector('.sldw-xsel').click(); document.getElementById('sldwDxf').click(); } finally { SharedDxf.download = o; }
    const sub = SharedDxf.parse(got[0].t), texts = sub.entities.filter(e => e.type === 'TEXT').map(e => e.get(1));
    return { f: got.map(q => q.f), ok: SharedDxf.validate(got[0].t).ok, nos: texts.filter(t => / OF \d+$/.test(t)), nSub: got[0].t.length, full: got[1].t }; });
  await ok(`4. Download DXF of selected: ${dx.f[0]}, valid, sheets 2, 5, 6 only (${dx.nSub} of ${dx.full.length} chars); the full file unchanged`, () => {
    assert.ok(dx.ok && /_substructure_sheets_2_5-6\.dxf$/.test(dx.f[0]) && /_substructure_sheets\.dxf$/.test(dx.f[1]) && dx.nSub < dx.full.length);
    assert.deepEqual(dx.nos.sort(), [2, 5, 6].map(k => `${k} OF ${s0.N}`).sort()); assert.ok(full0 === dx.full, 'full DXF changed'); });
  await p.fill('#sldwRng', '8-10, 12, x, 99'); await p.press('#sldwRng', 'Enter');
  const s3 = await st(), msg = await p.textContent('.sldw-msg');
  await p.click('#sldwNone'); const s4 = await st(); await p.click('#sldwAll'); const s5 = await st(); await p.click('#sldwNone');
  await ok('5. range "8-10, 12, x, 99", None, All', () => { assert.deepEqual(s3.ticked, [2, 5, 6, 8, 9, 10, 12]); assert.ok(/not read: x/.test(msg) && /no sheet 99/.test(msg), msg);
    assert.ok(s4.n === 0 && s4.dis.every(Boolean)); assert.equal(s5.n, s0.N); });
  await box(2); await box(5); await box(6);
  await p.selectOption('#sldwPaper', 'D'); await p.waitForSelector('#tab-drawings .sldw-box svg');
  const sD = await st(), want = Object.entries(sD.ids).filter(([, id]) => [2, 5, 6].map(k => s0.ids[k]).includes(id)).map(([k]) => +k);
  await p.selectOption('#sldwPaper', 'B'); await p.waitForSelector('#tab-drawings .sldw-box svg');
  const sB = await st(), P1 = await p.evaluate(() => JSON.stringify(Object.assign({}, P, { ui: undefined }))), ls1 = await p.evaluate(() => Object.keys(localStorage).sort());
  await ok(`6. kept across paper D (${want.join(', ')}) and back to B; not saved`, () => { assert.deepEqual(sD.ticked, want); assert.deepEqual(sB.ticked, [2, 5, 6]); assert.equal(P1, P0);
    assert.deepEqual(ls1.filter(k => !ls0.includes(k)).filter(k => !/^subloads_dwg(Sheet|Paper)_v1$/.test(k) && !/autosave|subloads2?_/i.test(k)), []); });
  await ok('7. console errors: 0', () => assert.deepEqual(errs, []));
} catch (e) { fails++; console.log('  FAIL ' + (e && e.stack || e)); }
await b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
