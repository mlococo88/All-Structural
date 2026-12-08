#!/usr/bin/env node
// Abutment calculator (abutment_calculator.html), Drawings tab: tick sheets to print or download only those (ABSEL, 2026-12-08; the engineer's
// request carried from Steel Bridge SBSEL). Display / export only: no computed result, no saved key.
//   node tests/smoke/abutment-drawings-select.mjs
// 1. The sheet list has a tick box per sheet; ticking one does not pick (preview) it; a click elsewhere on the row still does.
// 2. The range entry "2, 4-5" ticks sheets 2, 4, 5 ("3 of N sheets selected"); "x, 99" reports "Not read: x" and "No sheet 99".
// 3. Print selected sends exactly those sheets, in sheet order (SharedDxf.printSheets stubbed); Download DXF of selected saves a valid file
//    named …_abutment_sheets_2_4-5.dxf holding sheets 2, 4, 5 ("n OF N") and no other; Download DXF (full set) unchanged by the selection.
// 4. The ticks survive a redraw (another sheet picked); None clears them (buttons disabled); the header box ticks all; S is unchanged;
//    no new localStorage key; no console errors; no horizontal scroll at 390 px.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { openPage, REPO } from '../lib.mjs';

const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO, 'shared/dxf.js'), 'utf8'), ctx); const X = ctx.window.SharedDxf;
let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };
const FILE = path.join(REPO, 'abutment_calculator.html');

for (const vw of [1440, 390]) {
  console.log(`${vw} px`);
  const o = await openPage(FILE, { vw, vh: 900 }), p = o.p; await p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
  const s0 = await p.evaluate(() => JSON.stringify(S)), k0 = await p.evaluate(() => Object.keys(localStorage).sort().join(','));
  await p.click('#tabbar .tab[data-tab="tab-dwg"]'); await p.waitForSelector('.abdwBox svg', { timeout: 30000 });
  const st = () => p.evaluate(() => ({ n: document.querySelector('.abdwSelN').textContent, cur: ABDW.cur, sel: [...ABDW.sel],
    ticked: [...document.querySelectorAll('input[data-abdwsel]')].filter(c => c.checked).map(c => c.dataset.abdwsel),
    ps: [...document.querySelectorAll('.abdwPSel')].map(b => b.textContent + (b.disabled ? ' (disabled)' : '')), ids: ABDW.B.S.map(s => s.id), msg: document.querySelector('#abdwRngMsg').textContent }));
  let a = await st(); const N = a.ids.length;
  check(N >= 6 && a.n === `0 of ${N} sheets selected` && a.ps.every(t => /\(0\) \(disabled\)$/.test(t)), `nothing ticked at first: "${a.n}", ${a.ps.join(' / ')}`);
  // 1. the box does not pick the sheet; the row does
  await p.click(`input[data-abdwsel="${a.ids[2]}"]`); a = await st();
  check(a.cur === a.ids[0] && a.sel.join() === a.ids[2] && a.n === `1 of ${N} sheets selected`, `tick sheet 3: not previewed (shown: ${a.cur}), "${a.n}"`);
  await p.click(`input[data-abdwsel="${a.ids[2]}"]`); a = await st();
  check(a.sel.length === 0, 'untick sheet 3');
  // 2. range
  await p.fill('#abdwRng', '2, 4-5'); await p.press('#abdwRng', 'Enter'); a = await st();
  check(a.sel.join() === [a.ids[1], a.ids[3], a.ids[4]].join() && a.ticked.join() === a.sel.join() && a.n === `3 of ${N} sheets selected` && a.ps.every(t => t === 'Print selected (3)'), `range "2, 4-5": ${a.sel.join(', ')}; "${a.n}"`);
  await p.fill('#abdwRng', 'x, 99'); await p.click('#abdwRngGo'); a = await st();
  check(/No sheet 99/.test(a.msg) && /Not read: x/.test(a.msg) && a.sel.length === 3, `range "x, 99": "${a.msg}", the ticks kept`);
  // 3. print / DXF of the selection
  const pr = await p.evaluate(() => { const f = SharedDxf.printSheets; let got = null; SharedDxf.printSheets = (l, o) => { got = { titles: l.map(q => q.title), paper: o && o.paper }; };
    document.querySelector('.abdwPSel').click(); SharedDxf.printSheets = f; return { got, want: ABDW.B.S.filter(s => ABDW.sel.has(s.id)).map(s => s.title) }; });
  check(pr.got && pr.got.titles.join('|') === pr.want.join('|') && pr.got.titles.length === 3 && pr.got.paper.join('x') === '17x11', `Print selected: ${pr.got && pr.got.titles.join(' | ')} on ${pr.got && pr.got.paper.join(' x ')}`);
  const full0 = await p.evaluate(() => ABDW.B.D.toDXF({ ltscale: 1 }));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.abdwXSel')]);
  const txt = fs.readFileSync(await dl.path(), 'utf8'), v = X.validate(txt), has = n => new RegExp(`\\r?\\n${n} OF ${N}\\r?\\n`).test(txt);
  const which = Array.from({ length: N }, (_, i) => i + 1).filter(has);
  check(v.ok && /_abutment_sheets_2_4-5\.dxf$/.test(dl.suggestedFilename()) && which.join() === '2,4,5' && txt.length < full0.length, `DXF of selected: ${dl.suggestedFilename()}, valid ${v.ok}, sheets ${which.join(', ')}, ${txt.length} of ${full0.length} chars`);
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#abdwDxf')]);
  const t2 = fs.readFileSync(await dl2.path(), 'utf8');
  check(t2 === full0 && /_abutment_sheets\.dxf$/.test(dl2.suggestedFilename()), `Download DXF (full set): unchanged by the selection (${t2.length} chars)`);
  // 4. kept across a redraw; None; header box
  await p.click(`tr[data-abdw="${a.ids[1]}"] td:nth-child(3)`); a = await st();
  check(a.cur === a.ids[1] && a.ticked.join() === [a.ids[1], a.ids[3], a.ids[4]].join() && a.n === `3 of ${N} sheets selected`, `row click previews sheet 2 (${a.cur}); the ticks kept after the redraw`);
  await p.click('#abdwSelNone'); a = await st();
  check(a.sel.length === 0 && a.ps.every(t => /disabled/.test(t)), `None: "${a.n}", buttons disabled`);
  await p.click('#abdwSelAll'); a = await st();
  check(a.sel.length === N && a.n === `${N} of ${N} sheets selected`, `header box: all ticked ("${a.n}")`);
  const e = await p.evaluate(() => ({ s: JSON.stringify(S), k: Object.keys(localStorage).sort().join(','), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check(e.s === s0, 'the project (S) unchanged');
  check(e.k.split(',').filter(k => !k0.split(',').includes(k)).every(k => k === 'abutcalc_dwgSheet_v1'), `no new storage key (only the existing sheet key): ${e.k}`);
  check(e.sw <= e.cw, `no horizontal page scroll (${e.sw} <= ${e.cw})`);
  check(!o.errs.length, `console errors: ${o.errs.length} ${o.errs.slice(0, 3).join(' | ')}`);
  await o.b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
