#!/usr/bin/env node
// Abutment calculator (abutment_calculator.html): the keeper block drawn on the bridge seat sheet (ABKEYDW, 2026-12-13, AB-10). Display and
// export only: R.keeper (Tab 5 §5.6b, ABKEY) is read, nothing is computed.
//   1. Keeper off (the default project, and semi-integral): the seat sheet has no keeper view; its note (and the general notes) say it is designed and
//      drawn when turned on in panel I-10; no note says keeper blocks or shear keys are "NOT MODELLED"; anchor bolts and bearing anchorage
//      still are.
//   2. Keeper on (default 18 x 24 in, 6 #5; a 12 x 30 in block with 3 #6 and two blocks; semi-integral; skewed with a slab and a seat
//      elevation): the view "KEEPER BLOCK PLAN ON THE SEAT" with the L x b outline (a closed polyline L by b in), n bar dots inside it,
//      dimensions L and B, the bars' callout, the notes quoting V_u per block, phi V_n and D/C as R.keeper (Tab 5 5.6b) and the not-modelled
//      items (block height, position, embedment, anchorage, flexure); the seat note says the keeper block is designed and drawn; the sheet
//      links to Tab 5 §5.6b (o-str-keeper); the sheet fits, no text overlaps, every leader ends in an arrowhead and crosses no text, the DXF
//      is valid; the other sheets are those of keeper off with the same inputs apart from the design notes (no other sheet changes).
//   3. The Drawings tab with the keeper on (1440 and 390 px): the seat sheet previews, no sideways scroll, 0 console errors.
//   node tests/smoke/abutment-keeper-drawing.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { openPage, REPO } from '../lib.mjs';
import { textOverlaps, describe, textBoxes, segHitsPoly } from '../engine/overlap.mjs';

const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO, 'shared/dxf.js'), 'utf8'), ctx); const X = ctx.window.SharedDxf;
let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };
const FILE = path.join(REPO, 'abutment_calculator.html');
const ready = p => p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const withCase = (p, setup, probe) => p.evaluate(([su, pr]) => { const st = JSON.parse(JSON.stringify(S));
  try { eval('(' + su + ')')(); if (typeof migrate === 'function') migrate(); recalcAll(); return eval('(' + pr + ')')(); }
  catch (e) { return { err: String(e && e.stack || e) }; }
  finally { Object.keys(S).forEach(k => delete S[k]); Object.assign(S, st); recalcAll(); } }, [setup.toString(), probe.toString()]);
const PROBE = () => { const R = window.LAST_R, B = abdwBuild(R), t = B.D.toDXF({ ltscale: 1 }), K = R.keeper;
  return { valid: SharedDxf.validate(t).ok, K: K ? { bK: K.bK, LK: K.LK, nb: K.nb, bar: K.bar, Vu: K.Vu, phiVn: K.phiVn, dc: K.dc } : null,
    sheets: B.S.map(s => ({ id: s.id, k: s.k, over: s.over, src: s.src, E: B.D.E.slice(s.i0, s.iC).map(e => { const sh = Q => Q.map(q => [+(q[0] - s.ox).toFixed(6), +q[1].toFixed(6)]), c = Object.assign({}, e, { pts: sh(e.pts) }); if (e.pp) c.pp = sh(e.pp); return c; }) })) }; };   // each sheet from its own origin (a sheet's place in model space follows the widths of the sheets before it)
const texts = E => E.filter(e => e.t === 'TEXT').map(e => e.s);

const o = await openPage(FILE, { vw: 1400, vh: 1000 }), p = o.p; await ready(p);
console.log('1. Keeper off');
for (const [nm, su] of [['default', () => { S.keeper.on = 0; }], ['semi-integral', () => { S.keeper.on = 0; S.iab.type = 'semi'; }]]) {
  const r = await withCase(p, su, PROBE); if (r.err) { check(false, `${nm}: ${r.err}`); continue; }
  const seat = r.sheets.find(s => s.id === 'seat'), T = texts(seat.E).join('\n'), all = r.sheets.map(s => texts(s.E).join('\n')).join('\n');
  check(!r.K && !/KEEPER BLOCK PLAN/.test(T) && /KEEPER BLOCK \(SHEAR KEY\): DESIGNED AND DRAWN WHEN TURNED ON IN PANEL I-10/.test(T) && /ANCHOR BOLTS AND BEARING ANCHORAGE: NOT MODELLED/.test(T)
    && !/KEEPER BLOCKS, SHEAR KEYS/.test(all) && !/KEEPER[^\n]*NOT MODELLED/.test(all) && /KEEPER BLOCK \(SHEAR KEY\) ON THE SEAT: DESIGNED AND DRAWN WHEN TURNED ON IN PANEL I-10/.test(all), `${nm}: no keeper view; the note: designed and drawn when turned on; anchor bolts and bearing anchorage not modelled; no "keeper blocks, shear keys … not modelled"`);
}

console.log('2. Keeper on');
const cases = [
  ['default block 18 x 24 in, 6 #5', () => { S.keeper.on = 1; }],
  ['12 x 30 in, 3 #6, two blocks', () => { S.keeper.on = 1; S.keeper.b = 12; S.keeper.L = 30; S.keeper.bar = '6'; S.keeper.n = 3; S.keeper.nk = 2; }],
  ['semi-integral', () => { S.keeper.on = 1; S.iab.type = 'semi'; }],
  ['30° skew, approach slab, seat elevation', () => { S.keeper.on = 1; S.geom.skew = 30; S.apSlab.on = true; S.geom.elSeat = 100; }],
];
for (const [nm, su] of cases) {
  const r = await withCase(p, su, PROBE); if (r.err || !r.K) { check(false, `${nm}: ${r.err || 'no R.keeper'}`); continue; }
  const off = await withCase(p, { toString: () => `() => { (${su})(); S.keeper.on = 0; }` }, PROBE); if (off.err) { check(false, `${nm}, keeper off: ${off.err}`); continue; }
  const seat = r.sheets.find(s => s.id === 'seat'), E = seat.E, T = texts(E), K = r.K;
  const ti = E.find(e => e.t === 'TEXT' && /^KEEPER BLOCK PLAN ON THE SEAT/.test(e.s));
  const rect = E.filter(e => e.t === 'PL' && e.closed && /CONC$/.test(e.l) && e.pts.length === 4).find(e => { const xs = e.pts.map(q => q[0]), ys = e.pts.map(q => q[1]);
    return Math.abs(Math.max(...xs) - Math.min(...xs) - K.LK) < 1e-6 && Math.abs(Math.max(...ys) - Math.min(...ys) - K.bK) < 1e-6; });
  let nIn = 0; if (rect) { const xs = rect.pts.map(q => q[0]), ys = rect.pts.map(q => q[1]); nIn = E.filter(e => e.t === 'CIRCLE' && /REBAR$/.test(e.l) && e.pts[0][0] > Math.min(...xs) && e.pts[0][0] < Math.max(...xs) && e.pts[0][1] > Math.min(...ys) && e.pts[0][1] < Math.max(...ys)).length; }
  const has = re => T.some(s => re.test(s)), esc = v => String(v).replace('.', '\\.');
  check(!!ti && !!rect && nIn === K.nb, `${nm}: the view "KEEPER BLOCK PLAN ON THE SEAT", the ${K.LK} x ${K.bK} in outline, ${nIn} of ${K.nb} bar dots inside it`);
  const dimT = E.filter(e => e.t === 'DIM').map(d => d.s).concat(T);   // a dimension's text, or beside it when it does not fit
  check(dimT.some(t => /^L = /.test(t)) && dimT.some(t => /^B = /.test(t)) && has(new RegExp('^' + K.nb + ' #' + K.bar + ' CROSSING THE INTERFACE')),
    `${nm}: dimensions L and B; the callout "${K.nb} #${K.bar} CROSSING THE INTERFACE"`);
  check(has(new RegExp('^V_U = ' + esc(K.Vu.toFixed(1)) + ' KIP PER BLOCK, PHI V_N = ' + esc(K.phiVn.toFixed(1)) + ' KIP, D/C = ' + esc(K.dc.toFixed(3)) + '$')) && has(/^\(SHEAR FRICTION, TAB 5 5\.6B\)$/)
    && has(/^NOT MODELLED, DETAILER TO CONFIRM: BLOCK HEIGHT, POSITION$/) && has(/^ON THE SEAT, BAR EMBEDMENT AND ANCHORAGE, BLOCK FLEXURE$/) && has(/KEEPER BLOCK \(SHEAR KEY\): DESIGNED BY SHEAR FRICTION \(TAB 5 5\.6B\) AND DRAWN IN THE KEEPER BLOCK PLAN/)
    && has(/ANCHOR BOLTS AND BEARING ANCHORAGE: NOT MODELLED/) && seat.src.some(q => q[1] === 'o-str-keeper')
    && r.sheets.some(s => s.id === 'notes' && texts(s.E).some(t => /^KEEPER BLOCK \(SHEAR KEY\) ON THE SEAT: DESIGNED \(TAB 5 5\.6B\) AND DRAWN IN PLAN ON THE BRIDGE SEAT SHEET/.test(t))),
    `${nm}: notes V_u ${K.Vu.toFixed(1)} kip per block, phi V_n ${K.phiVn.toFixed(1)} kip, D/C ${K.dc.toFixed(3)} (as R.keeper, Tab 5 5.6b); not-modelled items named; seat and general notes "designed and drawn"; link to §5.6b`);
  const ov = textOverlaps({ E }, X), ld = E.filter(e => e.t === 'LINE' && /LEADER$/.test(e.l)), ar = E.filter(e => e.t === 'SOLID' && e.op), TB = textBoxes({ E }, X);
  const tipOk = ar.every(a => ld.some(e => Math.hypot(e.pts[0][0] - a.pts[0][0], e.pts[0][1] - a.pts[0][1]) < 1e-9)), cross = [];
  ld.forEach(e => TB.forEach(b => { if (segHitsPoly(b.poly, e.pts)) cross.push(`"${b.s}"`); }));
  check(r.valid && !seat.over && ov.length === 0 && ar.length * 2 === ld.length && tipOk && cross.length === 0,
    `${nm}: seat sheet 1:${seat.k} fits, ${ov.length} text overlaps${ov.length ? ': ' + ov.slice(0, 3).map(describe).join(' | ') : ''}, ${ld.length / 2} leaders with arrowheads, ${cross.length} texts crossed by a leader${cross.length ? ' (' + cross.slice(0, 3).join(', ') + ')' : ''}; DXF valid`);
  const same = r.sheets.filter(s => s.id !== 'seat' && s.id !== 'notes').every(s => { const q = off.sheets.find(x => x.id === s.id); return q && JSON.stringify(q.E) === JSON.stringify(s.E); });
  check(same && r.sheets.length === off.sheets.length, `${nm}: every other sheet (notes apart) as with the keeper off`);
}

console.log('3. The Drawings tab with the keeper on');
for (const vw of [1440, 390]) {
  const q = await openPage(FILE, { vw, vh: 900 }), pp = q.p; await ready(pp);
  await pp.evaluate(() => { S.keeper.on = 1; recalcAll(); activateTab("tab-dwg"); });
  await pp.waitForTimeout(800);
  const has = await pp.evaluate(() => { const sel = document.getElementById('abdwSheet'); if (sel) { sel.value = 'seat'; sel.dispatchEvent(new Event('change', { bubbles: true })); } return !!sel; });
  await pp.waitForTimeout(800);
  const m = await pp.evaluate(() => ({ svg: [...document.querySelectorAll('svg')].some(s => /KEEPER BLOCK PLAN ON THE SEAT/.test(s.textContent)), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check(has && m.svg && m.sw <= m.cw && !q.errs.length, `${vw} px: the seat sheet previews with the keeper block plan; no sideways scroll (${m.sw} <= ${m.cw}); console errors ${q.errs.length}`);
  await pp.evaluate(() => { S.keeper.on = 0; });
  await q.b.close();
}
check(!o.errs.length, `console errors: ${o.errs.length}`);
await o.b.close();
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
