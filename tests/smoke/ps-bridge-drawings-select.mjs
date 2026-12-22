#!/usr/bin/env node
// PS Bridge SBSEL (2026-12-10; the Steel Bridge app's SBSEL, tests/smoke/steel-bridge-drawings-select.mjs): the Drawings tab's sheet selection
// (apps/ps-bridge/ui/drawings.js), headless Chromium, display / export only, the default project:
//   1. nothing ticked: Print selected and Download DXF of selected disabled, count 0;
//   2. tick sheets 2, 3 and 5 by their boxes: the count 3, the header box indeterminate, the previewed sheet unchanged; a click on a row's
//      title still previews that sheet;
//   3. Print selected (SharedDxf.printSheets stubbed): exactly sheets 2, 3, 5 in sheet order, on 11 x 17 pages; the index bar's button the same;
//   4. Download DXF of selected (SharedDxf.download stubbed): a valid DXF, file name "_sheets_2-3_5", smaller than the full file; the full
//      Download DXF gives the same text before any tick and after the subset was written;
//   5. the range entry "6-7, x, 99": sheets 6 and 7 added, "x" and 99 reported; None clears; All ticks every sheet;
//   6. the selection survives a paper change (kept by drawing: a paper D sheet can hold several, CADPS); 0 console errors.
//   node tests/smoke/ps-bridge-drawings-select.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const { b, p, errs } = await openPage(path.join(REPO, 'apps/ps-bridge/index.html'), { vw: 1400, vh: 1000, dsf: 1 });
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const st = () => p.evaluate(() => ({
  n: +document.querySelector('.dwg-nsel').textContent, sheet: document.querySelector('#dwg_sheet').value,
  ticked: [...document.querySelectorAll('[data-dsel]')].filter(c => c.checked).map(c => +c.closest('tr').children[1].textContent),
  dis: [...document.querySelectorAll('.dwg-psel, .dwg-xsel')].map(x => x.disabled), all: document.querySelector('#dwg_selAll').checked, ind: document.querySelector('#dwg_selAll').indeterminate,
  ids: Object.fromEntries([...document.querySelectorAll('[data-dsel]')].map(c => [+c.closest('tr').children[1].textContent, c.dataset.dsel])),
  titles: Object.fromEntries([...document.querySelectorAll('.dwg-idx tbody tr')].map(r => [+r.children[1].textContent, r.children[2].firstChild.textContent])) }));
const box = k => p.click(`.dwg-idx tbody tr:nth-child(${k}) [data-dsel]`);
try {
  await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.click('#tabBar [data-otab="dwg"]'); await p.waitForSelector('.dwg-box svg', { timeout: 120000 }); await p.waitForFunction(() => document.querySelectorAll('[data-dsel]').length >= 8, null, { timeout: 300000 });
  await p.selectOption('#dwg_paper', 'B'); await p.waitForSelector('.dwg-box svg');
  const s0 = await st(), N = Object.keys(s0.ids).length;
  assert.ok(s0.n === 0 && s0.dis.length === 4 && s0.dis.every(Boolean) && !s0.all && !s0.ind, JSON.stringify(s0));
  const full0 = await p.evaluate(() => { let t = null; const o = SharedDxf.download; SharedDxf.download = x => { t = x; }; try { document.getElementById('dwg_dxf').click(); } finally { SharedDxf.download = o; } return t; });
  ok(`nothing ticked: count 0, the four buttons disabled (${N} sheets)`);

  await box(2); await box(3); await box(5);
  const s1 = await st();
  assert.deepEqual(s1.ticked, [2, 3, 5]); assert.ok(s1.n === 3 && s1.ind && !s1.all && s1.dis.every(d => !d) && s1.sheet === s0.sheet, JSON.stringify(s1));
  await p.click('.dwg-idx tbody tr:nth-child(4) td:nth-child(3)'); await p.waitForTimeout(300);
  const s2 = await st(); assert.ok(s2.sheet === s0.ids[4] && s2.n === 3, JSON.stringify({ sheet: s2.sheet, want: s0.ids[4] })); assert.deepEqual(s2.ticked, [2, 3, 5]);
  ok('ticks 2, 3, 5: count 3, header box indeterminate, preview unchanged; a row click previews (ticks kept)');

  const pr = await p.evaluate(() => { let got = null; const o = SharedDxf.printSheets; SharedDxf.printSheets = (l, opt) => { got = { titles: l.map(q => q.title), paper: opt.paper }; };
    try { document.getElementById('dwg_printSel').click(); } finally { SharedDxf.printSheets = o; } return got; });
  assert.deepEqual(pr.titles, [2, 3, 5].map(k => s0.titles[k]), JSON.stringify(pr)); assert.deepEqual(pr.paper, [17, 11]);
  const pr2 = await p.evaluate(() => { let got = null; const o = SharedDxf.printSheets; SharedDxf.printSheets = l => { got = l.map(q => q.title); };
    try { document.querySelector('.dwg-idx').closest('.secBody').querySelector('.dwg-psel').click(); } finally { SharedDxf.printSheets = o; } return got; });
  assert.deepEqual(pr2, pr.titles);
  ok('Print selected: sheets 2, 3, 5 in order on 11 x 17 pages (both buttons)');

  const dx = await p.evaluate(() => { const got = []; const o = SharedDxf.download; SharedDxf.download = (t, f) => got.push({ t, f });
    try { document.getElementById('dwg_dxfSel').click(); document.getElementById('dwg_dxf').click(); } finally { SharedDxf.download = o; }
    return { f: got.map(q => q.f), ok: SharedDxf.validate(got[0].t).ok, okFull: SharedDxf.validate(got[1].t).ok, nSub: got[0].t.length, nFull: got[1].t.length, full: got[1].t }; });
  assert.ok(dx.ok && dx.okFull && /_drawings_sheets_2-3_5\.dxf$/.test(dx.f[0]) && /_drawings\.dxf$/.test(dx.f[1]) && dx.nSub < dx.nFull, JSON.stringify({ f: dx.f, ok: dx.ok, nSub: dx.nSub, nFull: dx.nFull }));
  assert.ok(full0 === dx.full, `full DXF changed: ${full0.length} -> ${dx.full.length}`);
  ok(`Download DXF of selected: valid, ${dx.f[0].split('/').pop()}, ${dx.nSub} < ${dx.nFull} bytes; the full file unchanged`);

  await p.fill('#dwg_rng', '6-7, x, 99'); await p.press('#dwg_rng', 'Enter');
  const s3 = await st(), msg = await p.textContent('#dwg_rngMsg');
  assert.deepEqual(s3.ticked, [2, 3, 5, 6, 7]); assert.ok(/not read: x/.test(msg) && /no sheet 99/.test(msg), msg);
  await p.click('#dwg_selNone'); const s4 = await st(); assert.ok(s4.n === 0 && s4.dis.every(Boolean));
  await p.click('#dwg_selAllL'); const s5 = await st(); assert.ok(s5.n === N && s5.all && !s5.ind, `${s5.n} of ${N}`);
  ok('range "6-7, x, 99": 6, 7 added, x and 99 reported; None clears; All ticks every sheet');

  await p.click('#dwg_selNone'); const nOf = (q, id) => +Object.keys(q.ids).find(k => q.ids[k] === id);
  await box(nOf(s5, 'plan')); await box(nOf(s5, 'summ')); await p.selectOption('#dwg_paper', 'D'); await p.waitForSelector('.dwg-box svg'); await p.waitForTimeout(300);
  const s6 = await st(), sumD = +Object.keys(s6.titles).find(k => /DESIGN SUMMARY/.test(s6.titles[k])); assert.deepEqual(s6.ticked, [nOf(s6, 'plan'), sumD]);
  await box(sumD); const s7 = await st(); assert.deepEqual(s7.ticked, [nOf(s6, 'plan')]);
  ok(`the selection kept across a paper change; CADPS: a drawing ticked on paper B stays ticked on the paper D sheet that holds it ("${s6.titles[sumD]}"), and one click unticks that sheet`);
  assert.deepEqual(errs, []);
  console.log(`\n${n} passed`);
} finally { await b.close(); }
