#!/usr/bin/env node
// SBSEL (2026-12-08, engineer's request): the Steel Bridge Drawings tab's sheet selection (apps/steel-bridge/ui/drawings.js), headless Chromium
// (tests/lib.mjs openPage), display / export only:
//   1. nothing ticked: Print selected and Download DXF of selected disabled, count 0;
//   2. tick sheets 3, 5 and 6 by their boxes: the count 3, the header box indeterminate, the previewed sheet unchanged (a box does not preview);
//      a click elsewhere in a row still previews that sheet (its box not ticked by it);
//   3. Print selected: SharedDxf.printSheets (stubbed) receives exactly sheets 3, 5, 6 in sheet order, on paper B pages (as Print all sheets);
//   4. Download DXF of selected (SharedDxf.download stubbed): a valid DXF holding the title-block texts of sheets 3, 5, 6 and of no other sheet; the
//      full Download DXF gives the same text before any tick and after the subset was written (the built drawing untouched; the full file's
//      bytes against main: tests/smoke/steel-bridge-dxf-unchanged.mjs and the DXF baselines);
//   (CAD-5, 2026-12-13: sheet 3, not 2: on paper B sheet 2 is now the cover's second sheet, whose sheet index lists every title)
//   5. the range entry "8-10, 12, x, 99": sheets 8, 9, 10 and 12 added, "x" and 99 reported; None clears; All ticks every sheet;
//   6. the selection survives a redraw (an input change, results recalculated) and a paper change (B then D: kept by sheet id);
//   (SBSET, 2026-12-29: the plans set, about 14 sheets on paper D; the files are named _plans)
//   7. 0 console errors.
//   node tests/smoke/steel-bridge-drawings-select.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const t0 = Date.now();
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 1000, ls: { ...SBD_SEED } });
const st = () => p.evaluate(() => ({
  n: +document.querySelector('.dwg-nsel').textContent, sheet: document.querySelector('#dwg_sheet').value,
  ticked: [...document.querySelectorAll('[data-dsel]')].filter(c => c.checked).map(c => +c.closest('tr').children[1].textContent),
  dis: [...document.querySelectorAll('.dwg-psel, .dwg-xsel')].map(x => x.disabled), all: document.querySelector('#dwg_selAll').checked, ind: document.querySelector('#dwg_selAll').indeterminate,
  ids: Object.fromEntries([...document.querySelectorAll('[data-dsel]')].map(c => [+c.closest('tr').children[1].textContent, c.dataset.dsel])),
  titles: Object.fromEntries([...document.querySelectorAll('.dwg-idx tbody tr')].map(r => [+r.children[1].textContent, r.children[2].firstChild.textContent])) }));
const box = n => p.click(`.dwg-idx tbody tr:nth-child(${n}) [data-dsel]`);
const calculated = () => p.waitForFunction(() => /Results: calculated/.test(document.querySelector('#out').innerText) && document.querySelectorAll('[data-dsel]').length > 10, null, { timeout: 180000 });
try {
  await p.click('#inTabs [data-itab="xsec"]');
  await p.click('#tabBar [data-otab="dwg"]');
  await calculated();
  // paper B (the print case at plot scale)
  await p.selectOption('#dwg_paper', 'B'); await calculated();
  const s0 = await st();
  assert.ok(s0.n === 0 && s0.dis.every(Boolean) && s0.dis.length === 4 && !s0.all && !s0.ind, JSON.stringify(s0));
  const N = Object.keys(s0.ids).length;
  const full0 = await p.evaluate(() => { let t = null; const o = SharedDxf.download; SharedDxf.download = x => { t = x; }; try { document.getElementById('dwg_dxf').click(); } finally { SharedDxf.download = o; } return t; });
  // 2. tick 3, 5, 6: the preview unchanged
  await box(3); await box(5); await box(6);
  const s1 = await st();
  assert.deepEqual(s1.ticked, [3, 5, 6]); assert.ok(s1.n === 3 && s1.ind && !s1.all && s1.dis.every(d => !d) && s1.sheet === s0.sheet, JSON.stringify(s1));
  // a click on a row's title previews it (no tick)
  await p.click('.dwg-idx tbody tr:nth-child(4) td:nth-child(3)'); await p.waitForTimeout(200);
  const s2 = await st();
  assert.ok(s2.sheet === s0.ids[4] && s2.n === 3, JSON.stringify({ sheet: s2.sheet, want: s0.ids[4], n: s2.n }));
  assert.deepEqual(s2.ticked, [3, 5, 6], 'kept after the preview redraw');
  // 3. Print selected
  const pr = await p.evaluate(() => { let got = null; const o = SharedDxf.printSheets; SharedDxf.printSheets = (l, opt) => { got = { titles: l.map(q => q.title), paper: opt.paper }; };
    try { document.getElementById('dwg_printSel').click(); } finally { SharedDxf.printSheets = o; } return got; });
  assert.deepEqual(pr.titles, [3, 5, 6].map(k => s0.titles[k]), JSON.stringify(pr)); assert.deepEqual(pr.paper, [17, 11]);
  // the index bar's Print selected is the same
  const pr2 = await p.evaluate(() => { let got = null; const o = SharedDxf.printSheets; SharedDxf.printSheets = l => { got = l.map(q => q.title); };
    try { document.querySelector('.dwg-idx').closest('.secBody').querySelector('.dwg-psel').click(); } finally { SharedDxf.printSheets = o; } return got; });
  assert.deepEqual(pr2, pr.titles);
  // 4. DXF of the selection; the full set unchanged
  const dx = await p.evaluate(() => { const got = []; const o = SharedDxf.download; SharedDxf.download = (t, f) => got.push({ t, f });
    try { document.getElementById('dwg_dxfSel').click(); document.getElementById('dwg_dxf').click(); } finally { SharedDxf.download = o; }
    const sub = SharedDxf.parse(got[0].t), texts = sub.entities.filter(e => e.type === 'TEXT').map(e => e.get(1));
    return { f: got.map(q => q.f), ok: SharedDxf.validate(got[0].t).ok, okFull: SharedDxf.validate(got[1].t).ok, texts, nSub: got[0].t.length, nFull: got[1].t.length, full: got[1].t };
  });
  assert.ok(dx.ok && dx.okFull && /_plans_sheets_3_5-6\.dxf$/.test(dx.f[0]) && /_plans\.dxf$/.test(dx.f[1]) && dx.nSub < dx.nFull, JSON.stringify({ f: dx.f, ok: dx.ok, okFull: dx.okFull, nSub: dx.nSub, nFull: dx.nFull }));
  for (let k = 1; k <= N; k++) {
    const has = dx.texts.includes(s0.titles[k].toUpperCase()) || dx.texts.includes(s0.titles[k]);
    if ([3, 5, 6].includes(k)) assert.ok(has, `sheet ${k} title in the subset DXF: ${s0.titles[k]}`);
  }
  // the full file: the same text before any sheet was ticked and after the subset was written (the subset does not touch the built drawing)
  assert.ok(full0 === dx.full, `full DXF changed: ${full0.length} -> ${dx.full.length}`);
  // sheets not ticked: none of their titles unique to them appears in the subset
  const uniq = k => Object.values(s0.titles).filter(t => t === s0.titles[k]).length === 1 && ![3, 5, 6].some(j => s0.titles[j].startsWith(s0.titles[k]) || s0.titles[k].startsWith(s0.titles[j]));
  const others = Object.keys(s0.titles).map(Number).filter(k => ![3, 5, 6].includes(k) && uniq(k));
  const leak = others.filter(k => dx.texts.includes(s0.titles[k]));
  assert.deepEqual(leak, [], 'other sheets\' titles in the subset DXF');
  // 5. range entry
  await p.fill('#dwg_rng', '8-10, 12, x, 99'); await p.press('#dwg_rng', 'Enter');
  const s3 = await st(), msg = await p.textContent('#dwg_rngMsg');
  assert.deepEqual(s3.ticked, [3, 5, 6, 8, 9, 10, 12]); assert.ok(s3.n === 7 && /not read: x/.test(msg) && /no sheet 99/.test(msg), msg);
  await p.click('#dwg_selNone'); const s4 = await st(); assert.ok(s4.n === 0 && !s4.ticked.length && s4.dis.every(Boolean), JSON.stringify(s4.ticked));
  await p.click('#dwg_selAllL'); const s5 = await st(); assert.ok(s5.n === N && s5.all && !s5.ind, `${s5.n} of ${N}`);
  await p.click('#dwg_selAll'); const s6 = await st(); assert.equal(s6.n, 0, 'header box clears');
  await box(3); await box(5); await box(6);
  // 6. survives an input change (redraw, recalculation) and a paper change
  await p.fill('[data-path="deck.haunch"]', '2.5'); await p.press('[data-path="deck.haunch"]', 'Tab');
  await p.waitForTimeout(300); await calculated(); await p.waitForTimeout(300);
  const s7 = await st(); assert.deepEqual(s7.ticked, [3, 5, 6], 'kept across an input change'); assert.equal(await p.inputValue('#dwg_rng'), '8-10, 12, x, 99');
  const idsB = [3, 5, 6].map(k => s0.ids[k]);
  await p.selectOption('#dwg_paper', 'D'); await calculated();
  const s8 = await st(), want = Object.entries(s8.ids).filter(([, id]) => idsB.includes(id)).map(([k]) => +k);
  assert.deepEqual(s8.ticked, want, 'paper D: the same sheet ids ticked');
  await p.selectOption('#dwg_paper', 'B'); await calculated();
  const s9 = await st(); assert.deepEqual(s9.ticked, [3, 5, 6], 'back to paper B: the same sheets');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  Drawings sheet selection: ${N} sheets (paper B); 3, 5, 6 ticked (count, header box, preview unchanged), row click previews; Print selected -> ${pr.titles.length} pages in order; DXF of selected valid, ${dx.nSub} of ${dx.nFull} chars, its titles only; full DXF unchanged; range 8-10, 12 (+ errors reported); None / All / header; kept across an input change and paper D (${want.join(', ')}) and back; 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1;
} finally { await b.close(); }
