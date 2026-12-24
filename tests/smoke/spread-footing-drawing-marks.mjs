#!/usr/bin/env node
// Spread Footing, Drawings tab: the steel-bridge chat's drawing upgrades (SFDA, 2026-12-08; Steel Bridge LDRA / DIM16 / LDRO / SFIL).
// Headless Chromium, file://, the pinned libraries from tests/libs. Projects: the default (two pedestals), the default with the water
// table 2 ft below grade (its W.T. label beside the section), a 1 x 20 ft wall with horizontal bars, a single 1'-10 1/2" pedestal (bar
// spacing that does not read as an even 1/16 in run) and the default with top bars:
//   1. LDRA: every DIMENSION has filled arrowheads (dimGeo: two opaque SOLIDs, no ticks; the DXF dimension style SDA<k>, DIMTSZ 0,
//      DIMASZ 0.75 h / k); every callout leader (the bar callouts of sections A-A / B-B, the wall horizontal-bar callout) ends at the bar
//      in a filled arrowhead (an opaque 3-corner SOLID, 0.75 h long, 0.6 h wide, tip on the leader's first point, pointing along it);
//   2. DIM16: dimension texts in feet-inches to 1/16 in; a chained run that does not add up reads "n@d = sum" with the note
//      "(TOTAL ..: SPACING EXACT ..)" where that note fits along its run (check case: pedestal 22.5 in, cover 1.5 in to the bar face,
//      #8, 6 bars a face: centres 2 x (11.25 - 1.5 - 0.5) = 18.5 in apart, 18.5/5 = 3.7 in -> 3 11/16", x 5 = 18 7/16" = 1'-6 7/16");
//      the reinforcement schedule's bar lengths stay to 1/8 in;
//   3. LDRO: no leader (the arrowed callout polylines) starts in or crosses a text box (tests/engine/overlap.mjs), every sheet;
//      with --ref <git ref>: per sheet no more text overlaps and no more lines through a text than before, every sheet at the same scale
//      (the pedestal elevation's TOP OF FTG / TOP OF BOT MAT labels now sit beyond their lines, clear of the tie / bar chain);
//   4. SFIL: section fills: Color by default (S-CONC-FILL / S-PED-FILL SOLIDs at 50 %, behind every other entity of the view, inside
//      the outlines: footing and cut pedestals of A-A / B-B, the pedestal plan section; nothing on the plan, elevations, schedule, notes);
//      Hatch: stipple on S-CONC-HATCH / S-PED-HATCH, no colour; Color + hatch: both, colour at 30 %; Off: no fill entity and every other
//      entity identical to Color's; the choice kept per browser (sfd_dwgFill_v1) and the DXF valid in every mode;
//   5. SBSEL: the sheet index's boxes, All / None, the range box, Print selected and Download DXF of selected (only the ticked sheets'
//      entities; the full DXF unchanged);
//   6. 0 console errors.
//   node tests/smoke/spread-footing-drawing-marks.mjs [--file <file or git ref>] [--ref <git ref for the overlap counts>]
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { openPage, resolveFile, REPO } from '../lib.mjs';
import { textBoxes, segHitsPoly, textOverlaps, textLineHits } from '../engine/overlap.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const TOOL = 'Spread Footing.html';
const SRC = resolveFile(args.file || TOOL, TOOL);
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('  FAIL ' + msg); } else console.log('  ok   ' + msg); };
// SharedDxf in Node (dimGeo for the text boxes and arrowheads of the dimensions)
const ctx = { window: {}, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, 'shared/dxf.js'), 'utf8'), ctx);
const X = ctx.window.SharedDxf;

const PROJ = {
  default: '',
  water: "state.soil.dw=2;",
  wall: "state.geom.B=6;state.geom.L=22;state.peds=[state.peds[0]];const p=state.peds[0];p.label='Wall 1';p.elemType='wall';p.x=0;p.y=0;p.bx=1;p.by=20;p.h=3;"
    + "p.loads.D.P=240;p.loads.L.P=100;p.loads.Wx.Vx=20;p.loads.Wx.Mx=50;"
    + "Object.assign(p.reinf,{longSize:6,longMode:'faces',nx:2,ny:10,nTot:30,tieSize:0,tieSpc:12,cover:2,dowelLong:true,dowelN:14,dowelHook:'hook90'});p.wallIn.hSize='4';p.wallIn.hSpc=12;",
  ped6: "state.peds=[state.peds[0]];const p=state.peds[0];p.x=0;p.bx=1.875;p.by=1.875;Object.assign(p.reinf,{longSize:8,longMode:'faces',nx:6,ny:6,cover:1.5});",
  top: "state.freinf.topX={size:5,spc:12,mode:'spacing'};state.freinf.topY={size:5,spc:12,mode:'spacing'};"
};

async function dump(file) {
  const o = await openPage(file, {});
  await o.p.waitForSelector('#tabbar button[data-tab="tab-report"]');
  await o.p.waitForTimeout(1200);
  const out = {};
  for (const [nm, src] of Object.entries(PROJ)) {
    out[nm] = await o.p.evaluate(src => {
      state = defaultState(); migrateState(); SEL.asd = null; SEL.lrfd = null; SEL.asdLr = null;
      (new Function('state', src))(state);
      bindStaticInputs(); buildPedCards(); recalc();
      const B = sfdwBuild();
      return { S: B.S.map(s => ({ id: s.id, title: s.title, k: s.k, i0: s.i0, i1: s.i1, iv: s.iv })), E: JSON.parse(JSON.stringify(B.D.E)), dxf: B.D.toDXF({ ltscale: 1 }) };
    }, src);
  }
  return { o, out };
}

const ovCount = (E, s) => textOverlaps({ E: E.slice(s.i0, s.i1) }, X).length;
const isArrow = e => e.t === 'SOLID' && e.op && e.pts.length === 3 && !e.bg;

const { o, out } = await dump(SRC.file);
let REF = null;
if (args.ref) {   // the reference copy is written next to this tree's shared/ folder (shared/ is not changed by these upgrades), opened, then removed
  const r = resolveFile(args.ref + ':' + TOOL, TOOL), tmp = path.join(REPO, '.sfda-ref-' + process.pid + '.html'); fs.copyFileSync(r.file, tmp);
  try { const d = await dump(tmp); REF = d.out; await d.o.b.close(); } finally { fs.unlinkSync(tmp); } console.log('reference: ' + r.label); }

for (const [nm, B] of Object.entries(out)) {
  console.log('project ' + nm + ': ' + B.S.length + ' sheets');
  const dims = B.E.filter(e => e.t === 'DIM');
  check(dims.length > 0 && dims.every(e => e.ar && /^SDA/.test(e.ds)), 'LDRA: every dimension (' + dims.length + ') flagged for arrowheads, style SDA<k>');
  check(dims.every(e => { const G = X.dimGeo(e); const so = G.g.filter(q => q.t === 'SOLID' && q.op); return so.length === 2; }), 'LDRA: each dimension draws two filled arrowheads');
  const v = X.validate(B.dxf);
  check(v.ok, 'DXF structure check ' + JSON.stringify(v.errors.slice(0, 3)));
  check(!/\n142\n0\.07\n/.test(B.dxf.split('ENTITIES')[0].split('DIMSTYLE')[1] || ''), 'LDRA: no DIMTSZ 0.07 ticks in the DXF dimension styles');
  // leaders: the bar-layer polylines whose first point carries an arrowhead
  const arrows = B.E.filter(isArrow);
  const leaders = B.E.filter(e => e.t === 'PL' && !e.closed && /REBAR$/.test(e.l) && e.pts.length === 3);
  check(leaders.length > 0 && leaders.every(L => arrows.some(a => Math.hypot(a.pts[0][0] - L.pts[0][0], a.pts[0][1] - L.pts[0][1]) < 1e-6)), 'LDRA: every callout leader (' + leaders.length + ') ends at its bar in a filled arrowhead');
  const sizeOk = arrows.every(a => { const S = B.S.find(s => B.E.indexOf(a) >= s.i0 && B.E.indexOf(a) < s.i1); const h = 0.1 * S.k, tip = a.pts[0], m = [(a.pts[1][0] + a.pts[2][0]) / 2, (a.pts[1][1] + a.pts[2][1]) / 2], w = Math.hypot(a.pts[1][0] - a.pts[2][0], a.pts[1][1] - a.pts[2][1]), len = Math.hypot(tip[0] - m[0], tip[1] - m[1]); return len <= 0.75 * h + 1e-6 && Math.abs(w / len - 0.8) < 1e-6; });
  const cuts = arrows.filter(a => /CUT$/.test(a.l));   // SFGX (2026-12-24): the view arrows of the four section marks on the plan
  check(arrows.length - cuts.length === leaders.length && sizeOk, 'LDRA: ' + (arrows.length - cuts.length) + ' callout arrowheads, 0.75 h long (at most), width 0.8 x length');
  check(cuts.length === 4 && cuts.every(a => { const i = B.E.indexOf(a), s = B.S.find(s => s.id === 'plan'); return i >= s.i0 && i < s.i1; }), 'section marks: 4 view arrows, all on the plan sheet');
  // LDRO
  let hits = [];
  B.S.forEach(s => { const E = B.E.slice(s.i0, s.i1), tb = textBoxes({ E }, X);
    E.filter(e => e.t === 'PL' && !e.closed && /REBAR$/.test(e.l) && e.pts.length === 3).forEach(L => { for (let j = 0; j < L.pts.length - 1; j++) tb.forEach(b => { if (segHitsPoly(b.poly, [L.pts[j], L.pts[j + 1]])) hits.push(s.id + ': "' + b.s + '"'); }); }); });
  check(hits.length === 0, 'LDRO: no callout leader starts in or crosses a text ' + JSON.stringify(hits.slice(0, 4)));
  // overlaps: not more than before
  const ov = B.S.map(s => [s.id, ovCount(B.E, s)]);
  if (REF && REF[nm]) { const R0 = REF[nm]; const worse = ov.filter(([id, n]) => { const s0 = R0.S.find(q => q.id === id); return s0 && n > ovCount(R0.E, s0); });
    check(worse.length === 0, 'text overlaps per sheet not more than the reference ' + JSON.stringify(ov) + (worse.length ? ' worse: ' + JSON.stringify(worse) : '')); }
  if (REF && REF[nm]) { const R0 = REF[nm], lh = (Bx, s) => textLineHits({ E: Bx.E.slice(s.i0, s.i1).filter(e => !e.bg) }, X).length;
    const ks = B.S.map(s => { const s0 = R0.S.find(q => q.id === s.id); return [s.id, s.k, s0 && s0.k]; });
    check(ks.every(q => q[1] === q[2]), 'every sheet at the same plot scale as the reference ' + JSON.stringify(ks));
    const lw = B.S.map(s => { const s0 = R0.S.find(q => q.id === s.id); return [s.id, lh(B, s), s0 ? lh(R0, s0) : 0]; });
    check(lw.every(q => q[1] <= q[2]), 'lines through texts per sheet not more than the reference [id, now, before] ' + JSON.stringify(lw)); }
  else console.log('     text overlaps per sheet: ' + JSON.stringify(ov));
  // DIM16: the run notes clear of every other text
  const notes = B.E.filter(e => e.t === 'TEXT' && /SPACING EXACT/.test(e.s));
  if (notes.length) { const bad = []; B.S.forEach(s => { textOverlaps({ E: B.E.slice(s.i0, s.i1) }, X).forEach(q => { if (/SPACING EXACT|@.* = /.test(q.a.s + ' ' + q.b.s)) bad.push(q.a.s + ' x ' + q.b.s); }); });
    check(bad.length === 0, 'DIM16: ' + notes.length + ' run note(s) and their "n@d = sum" texts clear of every other text ' + JSON.stringify(bad.slice(0, 3))); }
}
// DIM16 check cases
{ const B = out.ped6, t = B.E.filter(e => e.t === 'DIM').map(e => e.s);
  check(t.filter(s => s === '5@3 11/16" = 1\'-6 7/16"').length === 2, 'DIM16: 1\'-10 1/2" pedestal, 6 #8 a face: both runs "5@3 11/16" = 1\'-6 7/16"" (centres 2 x 9.25 = 18.5 in apart, 18.5/5 = 3.7 in -> 3 11/16", x 5 = 18 7/16")');
  const nt = B.E.filter(e => e.t === 'TEXT' && /SPACING EXACT/.test(e.s));
  check(nt.every(e => e.s === '(TOTAL 1\'-6 1/2": SPACING EXACT 3.700 IN)' && e.s.length * e.hh * 0.9 <= 18.5 + 1e-6), 'DIM16: a run note only where it fits along its 18.5 in run (' + nt.length + ' at this scale)');
  const sch = B.S.find(s => s.id === 'sched'), st = B.E.slice(sch.i0, sch.i1).filter(e => e.t === 'TEXT').map(e => e.s);
  check(st.every(s => !/\d+\/16"/.test(s)), 'schedule bar lengths to 1/8 in (no 1/16)'); }
{ const t = out.default.E.filter(e => e.t === 'DIM').map(e => e.s);
  check(t.includes('10\'-0"') && t.includes('8\'-0"'), 'default: overall 10\'-0" x 8\'-0" dimensions'); }

// SFIL and SBSEL in the page
console.log('section fills and sheet selection (default project)');
const F = await o.p.evaluate(() => {
  state = defaultState(); migrateState(); bindStaticInputs(); buildPedCards(); recalc();
  const res = {}, sheetE = (B, id) => { const s = B.S.find(q => q.id === id); return B.D.E.slice(s.i0, s.i1); };
  for (const m of ['color', 'hatch', 'both', 'off']) { SFDW.fill = m; const B = sfdwBuild();
    const fe = B.D.E.filter(e => e.bg);
    res[m] = { n: fe.length, layers: [...new Set(fe.map(e => e.l))].sort(), op: [...new Set(fe.filter(e => e.t === 'SOLID').map(e => e.fo))], col: [...new Set(fe.filter(e => e.t === 'SOLID').map(e => e.sc))],
      by: Object.fromEntries(B.S.map(s => [s.id, sheetE(B, s.id).filter(e => e.bg).length])),
      first: B.S.filter(s => sheetE(B, s.id).some(e => e.bg)).every(s => { const E = sheetE(B, s.id), last = E.map(e => !!e.bg).lastIndexOf(true); return E.slice(0, last + 1).every(e => e.bg); }),
      rest: JSON.stringify(B.D.E.filter(e => !e.bg)), ok: SharedDxf.validate(B.D.toDXF({ ltscale: 1 })).ok,
      inside: (() => { const s = B.S.find(q => q.id === 'secA'), E = sheetE(B, 'secA'), F = E.filter(e => e.bg && e.t === 'SOLID'), O = E.filter(e => !e.bg && e.t === 'PL' && e.closed && /CONC$|PED$/.test(e.l));
        return F.every(f => O.some(r => { const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]); return f.pts.every(p => p[0] >= Math.min(...xs) - 1e-6 && p[0] <= Math.max(...xs) + 1e-6 && p[1] >= Math.min(...ys) - 1e-6 && p[1] <= Math.max(...ys) + 1e-6); })); })() }; }
  SFDW.fill = null; let ls = null; try { localStorage.removeItem('sfd_dwgFill_v1'); } catch (e) {}
  return res;
});
check(F.color.n > 0 && F.color.layers.join() === 'S-CONC-FILL,S-PED-FILL' && F.color.op.join() === '0.5', 'Color: SOLIDs on S-CONC-FILL / S-PED-FILL at 50 % ' + JSON.stringify(F.color.layers));
check(F.color.by.plan === 0 && F.color.by.sched === 0 && F.color.by.notes === 0 && F.color.by.secA > 0 && F.color.by.secB > 0 && F.color.by.ped0 > 0, 'Color: fills on A-A, B-B and the pedestal plan sections only ' + JSON.stringify(F.color.by));
check(F.color.first && F.hatch.first && F.both.first, 'fills first in each sheet (behind the outlines, bars, text and dimensions)');
check(F.color.inside, 'fills inside the footing / pedestal outlines (A-A)');
check(F.hatch.layers.join() === 'S-CONC-HATCH,S-PED-HATCH' && F.hatch.op.length === 0, 'Hatch: stipple only, on S-CONC-HATCH / S-PED-HATCH ' + JSON.stringify(F.hatch.layers));
check(F.both.layers.join() === 'S-CONC-FILL,S-CONC-HATCH,S-PED-FILL,S-PED-HATCH' && F.both.op.join() === '0.3', 'Color + hatch: colour at 30 % under the stipple');
check(F.off.n === 0 && F.off.rest === F.color.rest && F.off.rest === F.hatch.rest, 'Off: no fill; every other entity identical in every mode');
check(F.color.ok && F.hatch.ok && F.both.ok && F.off.ok, 'DXF valid in every mode');

// UI: the fill select and the selection
const U = await o.p.evaluate(async () => {
  state = defaultState(); migrateState(); bindStaticInputs(); buildPedCards(); recalc();
  document.querySelector('#tabbar button[data-tab="tab-drawings"]').click(); renderDrawings();
  const T = document.getElementById('tab-drawings'), r = {};
  const sel = T.querySelector('#sfdwFill'); r.fill0 = sel && sel.value;
  sel.value = 'hatch'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  r.fillKey = localStorage.getItem('sfd_dwgFill_v1'); r.fill1 = SFDW.B.D.E.some(e => e.bg && /HATCH$/.test(e.l));
  const s2 = T.querySelector('#sfdwFill'); s2.value = 'color'; s2.dispatchEvent(new Event('change', { bubbles: true }));
  r.fillKey2 = localStorage.getItem('sfd_dwgFill_v1');
  // selection
  const full0 = SFDW.B.D.toDXF({ ltscale: 1 });
  const boxes = () => [...T.querySelectorAll('input[data-sfdwsel]')];
  r.nBoxes = boxes().length; r.nSheets = SFDW.B.S.length;
  boxes()[1].click(); boxes()[2].click();
  r.cnt = T.querySelector('#sfdwSelN').textContent; r.btn = T.querySelector('#sfdwPrintSel').textContent;
  let printed = null; const pr0 = SharedDxf.printSheets; SharedDxf.printSheets = (items, opt) => { printed = items.map(q => q.title); return { pages: items.length }; };
  T.querySelector('#sfdwPrintSel').click(); r.printed = printed;
  let saved = null; const dl0 = SharedDxf.download; SharedDxf.download = (txt, name) => { saved = { txt, name }; };
  T.querySelector('#sfdwDxfSel').click(); r.dxfName = saved && saved.name; r.dxfOk = saved && SharedDxf.validate(saved.txt).ok;
  r.titles = SFDW.B.S.map(s => s.title); const lines = new Set(saved ? saved.txt.split(/\r?\n/).map(q => q.trim()) : []); r.dxfTitles = r.titles.filter(t => lines.has(SharedDxf.str(t).toUpperCase()));
  T.querySelector('#sfdwSelNone').click(); r.none = T.querySelector('#sfdwSelN').textContent; r.dis = T.querySelector('#sfdwPrintSel').disabled;
  const rg = T.querySelector('#sfdwRng'); rg.value = '1, 3-4, x, 99'; T.querySelector('#sfdwRngGo').click();
  r.rng = T.querySelector('#sfdwSelN').textContent; r.rngMsg = T.querySelector('#sfdwRngMsg').textContent;
  renderDrawings(); r.kept = T.querySelector('#sfdwSelN').textContent;   // kept across a redraw
  T.querySelector('#sfdwSelAll').click(); r.all = T.querySelector('#sfdwSelN').textContent;
  T.querySelector('#sfdwDxf').click(); r.full = saved.txt === full0;
  SharedDxf.printSheets = pr0; SharedDxf.download = dl0;
  return r;
});
check(U.fill0 === 'color', 'fill select: Color by default');
check(U.fillKey === 'hatch' && U.fill1 && U.fillKey2 === null, 'fill select: Hatch kept per browser (sfd_dwgFill_v1), Color removes the key ' + JSON.stringify([U.fillKey, U.fillKey2]));
check(U.nBoxes === U.nSheets, 'a box per sheet (' + U.nBoxes + ')');
check(/^2 of \d+/.test(U.cnt) && /\(2\)/.test(U.btn), 'two ticked: "' + U.cnt + '", "' + U.btn + '"');
check(JSON.stringify(U.printed) === JSON.stringify(U.titles.slice(1, 3)), 'Print selected prints sheets 2 and 3 in order ' + JSON.stringify(U.printed));
check(U.dxfOk && /_sheets_2-3\.dxf$/.test(U.dxfName || ''), 'Download DXF of selected: valid, named ' + U.dxfName);
check(JSON.stringify(U.dxfTitles) === JSON.stringify(U.titles.slice(1, 3)), 'the subset DXF holds the titles of sheets 2, 3 only ' + JSON.stringify(U.dxfTitles));
check(/^0 of/.test(U.none) && U.dis, 'None: 0 selected, buttons disabled');
check(/^3 of/.test(U.rng) && /x/.test(U.rngMsg) && /99/.test(U.rngMsg), 'range "1, 3-4, x, 99": 3 ticked, "x" and 99 reported: ' + U.rngMsg);
check(/^3 of/.test(U.kept), 'selection kept across a redraw');
check(new RegExp('^' + U.nSheets + ' of').test(U.all), 'All: every sheet');
check(U.full, 'the full DXF unchanged by the selection');
check(o.errs.length === 0, '0 console errors ' + JSON.stringify(o.errs.slice(0, 3)));
await o.b.close();
console.log(failures ? failures + ' check(s) FAILED' : 'all checks pass');
process.exit(failures ? 1 : 0);
