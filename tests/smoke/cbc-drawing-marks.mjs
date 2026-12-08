#!/usr/bin/env node
// Concrete Beam Capacity, Beam Capacity tab > Drawings: the steel-bridge chat's drawing upgrades (CBDA, 2026-12-08; Steel Bridge LDRA /
// DIM16 / LDRO / SFIL / SBSEL, as Spread Footing SFDA). Headless Chromium, file://, the suite page (the Beam Capacity frame). Projects:
// a rectangular beam (the default section, factored), a T-beam (b_f 48, h_f 6 in, three layers), a 16 x 42 in beam with skin bars and a
// 7.3 in stirrup spacing (4 legs), a one-way slab with T&S bars, and an AASHTO beam:
//   1. LDRA: every DIMENSION has filled arrowheads (dimGeo: two opaque SOLIDs, no ticks; DXF dimension style SDA<k>); every callout
//      leader (CB-LEADER line) ends at its bar in a filled arrowhead (an opaque 3-corner SOLID, at most 0.75 h long, 0.6 h wide at full
//      length, tip on the leader's first point); the dot at the first bar of the layer callouts is gone;
//   2. DIM16: dimensions in feet-inches to 1/16 in (under 12 in as inches); check case: s = 7.3 in, 22 spaces: 7.3 -> 7 5/16" shown,
//      x 22 = 160.875 in = 13'-4 7/8"; the total 22 x 7.3 = 160.6 in -> 13'-4 5/8": "22@7 5/16" = 13'-4 7/8"" with the note
//      "(TOTAL 13'-4 5/8": SPACING EXACT 7.300 IN)"; 6 in spacing: "11@6"" (adds up, no note);
//   3. LDRO: no leader starts in or crosses a text box (tests/engine/overlap.mjs), every sheet; no text overlaps; on the T-beam the
//      flange-depth dimension h_f is on the right (the top bars' callout leader crossed its text "6"" on the left before);
//   4. SFIL: Color by default (CB-CONC-FILL SOLIDs at 50 %, behind every other entity of sheet 1, inside the section: one rectangle, or
//      web + flange for a T-beam; nothing on sheets 2 and 3); Hatch: stipple on CB-CONC-HATCH; Color + hatch: colour at 30 %; Off: no
//      fill entity and every other entity identical; kept per browser (rcbeam_dwgFill_v1, removed for Color); DXF valid in every mode;
//   5. SBSEL: a box per sheet, All / None, the range box, Print selected and Download DXF of selected (only the ticked sheets' entities;
//      the full DXF unchanged), the ticks kept across a redraw;
//   6. computed results (CC) identical with every fill mode; 0 console errors;
//   7. every sheet fits its drawing area (the slab's NOTES AND SCHEDULE sheet did not: its hook reference now goes on a second line where
//      the content is too wide); a slab with no stirrups: general notes "CLEAR COVER: .. TO THE BARS" and no stirrup-hook clause.
//   node tests/smoke/cbc-drawing-marks.mjs [--file <Concrete Beam Capacity.html>]
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { openPage, REPO } from '../lib.mjs';
import { textBoxes, segHitsPoly, textOverlaps } from '../engine/overlap.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = path.resolve(arg('file', path.join(REPO, 'Concrete Beam Capacity.html')));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const ctx = { window: {}, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, 'shared/dxf.js'), 'utf8'), ctx);
const X = ctx.window.SharedDxf;

const base = { code: 'ACI', memberType: 'beam', loadMode: 'factored', combos: [{ name: 'U', Mu: 150, Vu: 40, Tu: 0 }] };
const PROJ = {
  rect: base,
  tee: { ...base, sec: { type: 'tee', bw: 14, h: 30, bf: 48, hf: 6 }, layers: [{ n: 4, size: '8', face: 'tension', dMan: null }, { n: 2, size: '8', face: 'tension', dMan: null }, { n: 2, size: '5', face: 'compression', dMan: null }] },
  skin: { ...base, sec: { type: 'rect', bw: 16, h: 42 }, layers: [{ n: 4, size: '9', face: 'tension', dMan: null }, { n: 2, size: '6', face: 'compression', dMan: null }], skin: { size: '4', s: 8 }, stir: { present: true, size: '4', legs: 4, s: 7.3 } },
  slab: { proj: { name: 'Slab' }, code: 'ACI', memberType: 'slab', loadMode: 'factored', sec: { type: 'rect', bw: 12, h: 9 }, mat: { fc: 4, fy: 60, fyt: 60 }, cover: { cc: 0.75, req: 0.75, exposure: 'interior', userEdited: true }, tor: { present: false }, stir: { present: false, size: '4', legs: 2, s: 6 }, layers: [{ n: 1, s: 12, size: '5', face: 'tension', dMan: null }], slab: { stSize: '4', stS: 12 }, combos: [{ name: 'U', Mu: 6, Vu: 3, Tu: 0 }] },
  aashto: { ...base, code: 'AASHTO', sec: { type: 'rect', bw: 18, h: 36 }, layers: [{ n: 5, size: '9', face: 'tension', dMan: null }, { n: 2, size: '5', face: 'compression', dMan: null }] }
};
const isArrow = e => e.t === 'SOLID' && e.op && e.pts.length === 3 && !e.bg;

async function open(st) {
  const o = await openPage(FILE, { hash: '#capacity', vw: 1400, vh: 900, ls: { rcbeam_v2_auto: JSON.stringify(st) } });
  const f = await (await o.p.$('#suite-frame-capacity')).contentFrame();
  await f.waitForFunction(() => typeof computeAll === 'function' && typeof CC !== 'undefined' && CC, null, { timeout: 30000 });
  await o.p.waitForTimeout(1200);
  return { ...o, f };
}

for (const [nm, st] of Object.entries(PROJ)) {
  const o = await open(st);
  const B = await o.f.evaluate(() => { const B = cbdwBuild(); return { S: B.S.map(s => ({ id: s.id, k: s.k, i0: s.i0, i1: s.i1, over: s.over })), E: JSON.parse(JSON.stringify(B.D.E)), dxf: B.D.toDXF({ ltscale: 1 }) }; });
  console.log('--- project ' + nm + ': ' + B.S.length + ' sheets');
  const dims = B.E.filter(e => e.t === 'DIM');
  ok(dims.length > 0 && dims.every(e => e.ar && /^SDA/.test(e.ds)), 'LDRA: every dimension (' + dims.length + ') with arrowheads, style SDA<k>');
  ok(dims.every(e => X.dimGeo(e).g.filter(q => q.t === 'SOLID' && q.op).length === 2), 'LDRA: each dimension draws two filled arrowheads');
  ok(X.validate(B.dxf).ok, 'DXF structure check');
  const leaders = B.E.filter(e => e.t === 'LINE' && e.l === 'CB-LEADER'), arrows = B.E.filter(isArrow);
  ok(leaders.length > 0 && leaders.every(L => arrows.some(a => Math.hypot(a.pts[0][0] - L.pts[0][0], a.pts[0][1] - L.pts[0][1]) < 1e-6)), 'LDRA: every callout leader (' + leaders.length + ') ends at its bar in a filled arrowhead');
  const sizeOk = arrows.every(a => { const S = B.S.find(s => B.E.indexOf(a) >= s.i0 && B.E.indexOf(a) < s.i1), h = 0.1 * S.k, tip = a.pts[0], m = [(a.pts[1][0] + a.pts[2][0]) / 2, (a.pts[1][1] + a.pts[2][1]) / 2], w = Math.hypot(a.pts[1][0] - a.pts[2][0], a.pts[1][1] - a.pts[2][1]), len = Math.hypot(tip[0] - m[0], tip[1] - m[1]); return len <= 0.75 * h + 1e-6 && Math.abs(w / len - 0.8) < 1e-6; });
  ok(arrows.length === leaders.length && sizeOk, 'LDRA: ' + arrows.length + ' arrowheads, at most 0.75 h long, width 0.8 x length');
  ok(!B.E.some(e => e.t === 'CIRCLE' && e.l === 'CB-LEADER'), 'LDRA: no leader dots');
  const hits = [], ovs = [];
  B.S.forEach(s => { const E = B.E.slice(s.i0, s.i1), tb = textBoxes({ E }, X);
    E.filter(e => e.t === 'LINE' && e.l === 'CB-LEADER').forEach(L => tb.forEach(b => { if (segHitsPoly(b.poly, [L.pts[0], L.pts[1]])) hits.push(s.id + ': "' + b.s + '"'); }));
    textOverlaps({ E: E.filter(e => !e.bg) }, X).forEach(q => ovs.push(s.id + ': "' + q.a.s + '" x "' + q.b.s + '"')); });
  ok(hits.length === 0, 'LDRO: no callout leader starts in or crosses a text ' + JSON.stringify(hits.slice(0, 4)));
  ok(ovs.length === 0, 'no text overlaps ' + JSON.stringify(ovs.slice(0, 4)));
  const ds = dims.map(e => e.s), notes = B.E.filter(e => e.t === 'TEXT' && /SPACING EXACT/.test(e.s)).map(e => e.s);
  ok(ds.filter(t => !/^L_dh = /.test(t)).every(t => !/(^|[^'\d /-])(1[2-9]|[2-9]\d|\d{3,})(\s\d+\/\d+)?"/.test(t)), 'DIM16: no measured dimension of 12 in or more written in inches (L_dh keeps its stated text: rounded up to 1/8 in) ' + JSON.stringify(ds));
  ok(B.S.every(s => !s.over), 'every sheet fits its drawing area ' + JSON.stringify(B.S.map(s => [s.id, s.k, s.over])));
  if (nm === 'slab') { const s = B.S[2], tx = B.E.slice(s.i0, s.i1).filter(e => e.t === 'TEXT').map(e => e.s);
    ok(tx.some(t => /^5\. CLEAR COVER: 3\/4" TO THE BARS /.test(t)) && !tx.some(t => /STIRRUP/.test(t)) && tx.includes('ACI 318-19 TABLE 25.3.1'), 'slab without stirrups: notes say "TO THE BARS", no stirrup clause; the hook reference on its own line (the sheet fits)'); }
  if (nm === 'rect') { const s = B.S[2], tx = B.E.slice(s.i0, s.i1).filter(e => e.t === 'TEXT').map(e => e.s);
    ok(tx.some(t => /^5\. CLEAR COVER: 2" TO THE STIRRUPS /.test(t)) && tx.some(t => /STIRRUP HOOKS 135/.test(t)) && tx.some(t => /BEND; ACI 318-19 TABLE 25\.3\.1$/.test(t)), 'beam with stirrups: notes as before (one-line hook reference)'); }
  if (nm === 'rect') ok(ds.includes('1\'-0"') && ds.includes('1\'-6"') && ds.includes('11@6"') && notes.length === 0, 'DIM16: 12 x 18 in: 1\'-0", 1\'-6"; stirrups "11@6"" (adds up, no note)');
  if (nm === 'skin') ok(ds.includes('22@7 5/16" = 13\'-4 7/8"') && notes.length === 1 && notes[0] === '(TOTAL 13\'-4 5/8": SPACING EXACT 7.300 IN)', 'DIM16 check case: s = 7.3 in -> "22@7 5/16" = 13\'-4 7/8"" and "(TOTAL 13\'-4 5/8": SPACING EXACT 7.300 IN)" ' + JSON.stringify([ds, notes]));
  if (nm === 'tee') { const s = B.S[0], E = B.E.slice(s.i0, s.i1), hf = E.find(e => e.t === 'DIM' && e.s === '6"'), hd = E.find(e => e.t === 'DIM' && e.s === '2\'-6"' && e.ang === 90), bfd = E.find(e => e.t === 'DIM' && e.s === '4\'-0"');
    ok(hf && hd && bfd && Math.abs(hf.pts[2][0] - hd.pts[2][0] - 0.5 * s.k) < 1e-6 && hf.pts[2][0] > Math.max(bfd.pts[0][0], bfd.pts[1][0]), 'LDRO: T-beam h_f dimension "6"" on the right, 0.5 in (plotted) outside the h dimension'); }
  // SFIL
  const F = await o.f.evaluate(() => {
    const res = {}, cc0 = JSON.stringify(CC), sheetE = (B, i) => B.D.E.slice(B.S[i].i0, B.S[i].i1);
    for (const m of ['color', 'hatch', 'both', 'off']) { CBDW.fill = m; const B = cbdwBuild(), fe = B.D.E.filter(e => e.bg), E0 = sheetE(B, 0), last = E0.map(e => !!e.bg).lastIndexOf(true);
      const O = E0.filter(e => !e.bg && e.l === 'CB-CONC' && e.t === 'PL' && e.closed), xs = O.flatMap(r => r.pts.map(p => p[0])), ys = O.flatMap(r => r.pts.map(p => p[1]));
      res[m] = { n: fe.length, layers: [...new Set(fe.map(e => e.l))].sort(), op: [...new Set(fe.filter(e => e.t === 'SOLID').map(e => e.fo))], sol: fe.filter(e => e.t === 'SOLID').length,
        by: B.S.map((s, i) => sheetE(B, i).filter(e => e.bg).length), first: E0.slice(0, last + 1).every(e => e.bg),
        inside: fe.every(f => (f.pts || []).every(p => p[0] >= Math.min(...xs) - 1e-6 && p[0] <= Math.max(...xs) + 1e-6 && p[1] >= Math.min(...ys) - 1e-6 && p[1] <= Math.max(...ys) + 1e-6)),
        rest: JSON.stringify(B.D.E.filter(e => !e.bg)), ok: SharedDxf.validate(B.D.toDXF({ ltscale: 1 })).ok, cc: JSON.stringify(CC) === cc0 }; }
    CBDW.fill = null; try { localStorage.removeItem('rcbeam_dwgFill_v1'); } catch (e) {}
    return res; });
  const nS = nm === 'tee' ? 2 : 1;
  ok(F.color.layers.join() === 'CB-CONC-FILL' && F.color.op.join() === '0.5' && F.color.sol === nS, 'SFIL Color: ' + nS + ' SOLID(s) on CB-CONC-FILL at 50 %');
  ok(F.color.by[0] > 0 && F.color.by.slice(1).every(n => n === 0), 'SFIL: fills on sheet 1 only ' + JSON.stringify(F.color.by));
  ok(F.color.first && F.hatch.first && F.both.first, 'SFIL: fills first in sheet 1 (behind everything else)');
  ok(F.color.inside && F.hatch.inside, 'SFIL: fills inside the section outline');
  ok(F.hatch.layers.join() === 'CB-CONC-HATCH' && F.hatch.op.length === 0 && F.hatch.n > 20, 'SFIL Hatch: stipple only, on CB-CONC-HATCH (' + F.hatch.n + ')');
  ok(F.both.layers.join() === 'CB-CONC-FILL,CB-CONC-HATCH' && F.both.op.join() === '0.3', 'SFIL Color + hatch: colour at 30 % under the stipple');
  ok(F.off.n === 0 && F.off.rest === F.color.rest && F.off.rest === F.hatch.rest && F.off.rest === F.both.rest, 'SFIL Off: no fill; every other entity identical in every mode');
  ok(F.color.ok && F.hatch.ok && F.both.ok && F.off.ok, 'DXF valid in every mode');
  ok(F.color.cc && F.hatch.cc && F.both.cc && F.off.cc, 'computed results (CC) unchanged by the fill mode');
  if (nm === 'rect') {
    const U = await o.f.evaluate(() => {
      S.ui.tab = 'tabDrawings'; refresh();
      const T = () => document.getElementById('tabPages'), r = {};
      const sel = T().querySelector('#cbdwFill'); r.fill0 = sel && sel.value;
      sel.value = 'hatch'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      r.fillKey = localStorage.getItem('rcbeam_dwgFill_v1'); r.fill1 = CBDW.B.D.E.some(e => e.bg && /HATCH$/.test(e.l));
      const s2 = T().querySelector('#cbdwFill'); s2.value = 'color'; s2.dispatchEvent(new Event('change', { bubbles: true }));
      r.fillKey2 = localStorage.getItem('rcbeam_dwgFill_v1');
      const full0 = CBDW.B.D.toDXF({ ltscale: 1 });
      const boxes = () => [...T().querySelectorAll('input[data-cbdwsel]')];
      r.nBoxes = boxes().length; r.nSheets = CBDW.B.S.length;
      boxes()[0].click(); boxes()[2].click();
      r.cnt = T().querySelector('#cbdwSelN').textContent; r.btn = T().querySelector('#cbdwPrintSel').textContent; r.cur = CBDW.cur;
      let printed = null; const pr0 = SharedDxf.printSheets, P = window.parent.SharedDxf, pp0 = P && P.printSheets;
      const fake = items => { printed = items.map(q => q.title); return { pages: items.length }; }; SharedDxf.printSheets = fake; if (P) P.printSheets = fake;
      T().querySelector('#cbdwPrintSel').click(); r.printed = printed;
      let saved = null; const dl0 = SharedDxf.download; SharedDxf.download = (txt, name) => { saved = { txt, name }; };
      T().querySelector('#cbdwDxfSel').click(); r.dxfName = saved && saved.name; r.dxfOk = saved && SharedDxf.validate(saved.txt).ok;
      r.titles = CBDW.B.S.map(s => s.title); const lines = new Set(saved ? saved.txt.split(/\r?\n/).map(q => q.trim()) : []); r.dxfTitles = r.titles.filter(t => lines.has(SharedDxf.str(t).toUpperCase()));
      T().querySelector('#cbdwSelNone').click(); r.none = T().querySelector('#cbdwSelN').textContent; r.dis = T().querySelector('#cbdwPrintSel').disabled;
      const rg = T().querySelector('#cbdwRng'); rg.value = '2-3, x, 9'; T().querySelector('#cbdwRngGo').click();
      r.rng = T().querySelector('#cbdwSelN').textContent; r.rngMsg = T().querySelector('#cbdwRngMsg').textContent;
      refresh(); r.kept = T().querySelector('#cbdwSelN').textContent;
      T().querySelector('#cbdwSelAll').click(); r.all = T().querySelector('#cbdwSelN').textContent;
      T().querySelector('#cbdwDxf').click(); r.full = saved.txt === full0;
      SharedDxf.printSheets = pr0; if (P) P.printSheets = pp0; SharedDxf.download = dl0;
      r.notes = T().innerText; return r; });
    ok(U.fill0 === 'color', 'fill select: Color by default');
    ok(U.fillKey === 'hatch' && U.fill1 && U.fillKey2 === null, 'fill select: Hatch kept per browser (rcbeam_dwgFill_v1), Color removes the key');
    ok(U.nBoxes === U.nSheets && U.nSheets === 3, 'a box per sheet (' + U.nBoxes + ')');
    ok(/^2 of 3/.test(U.cnt) && /\(2\)/.test(U.btn) && U.cur === 'sec', 'two ticked (a box does not change the sheet shown): "' + U.cnt + '", "' + U.btn + '"');
    ok(JSON.stringify(U.printed) === JSON.stringify([U.titles[0], U.titles[2]]), 'Print selected prints sheets 1 and 3 in order ' + JSON.stringify(U.printed));
    ok(U.dxfOk && /_sheets_1_3\.dxf$/.test(U.dxfName || ''), 'Download DXF of selected: valid, named ' + U.dxfName);
    ok(JSON.stringify(U.dxfTitles) === JSON.stringify([U.titles[0], U.titles[2]]), 'the subset DXF holds the titles of sheets 1 and 3 only ' + JSON.stringify(U.dxfTitles));
    ok(/^0 of/.test(U.none) && U.dis, 'None: 0 selected, buttons disabled');
    ok(/^2 of/.test(U.rng) && /x/.test(U.rngMsg) && /9/.test(U.rngMsg), 'range "2-3, x, 9": 2 ticked, "x" and 9 reported: ' + U.rngMsg);
    ok(/^2 of/.test(U.kept), 'selection kept across a redraw');
    ok(/^3 of 3/.test(U.all), 'All: every sheet');
    ok(U.full, 'the full DXF unchanged by the selection');
    ok(/Dimensions:/.test(U.notes) && /Section fills:/.test(U.notes) && /Selection:/.test(U.notes), 'notes on the tab: Dimensions, Section fills, Selection');
  }
  ok(o.errs.length === 0, '0 console errors ' + JSON.stringify(o.errs.slice(0, 3)));
  await o.b.close();
}
console.log(fails ? fails + ' check(s) FAILED' : 'all checks pass');
process.exit(fails ? 1 : 0);
