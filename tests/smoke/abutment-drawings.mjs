#!/usr/bin/env node
// Abutment calculator (abutment_calculator.html): the approach slab in the 3D view (AB3A) and the Drawings tab (ABDW), 2026-11-10.
// Display only: nothing here checks or changes a computed result (tests/smoke/abutment-pile-group-parity.mjs compares LAST_R main vs branch).
//   1. 3D view: no approach slab (panel I-0b off, or the equivalent dead load only) -> no slab mesh and the "Approach slab" layer toggle
//      disabled; slab on -> the slab drawn (conventional, semi-integral, integral) with its top at the top of the backwall / wall, and the
//      toggle hides it; the toggle is a per-browser key (abutcalc_d3ApSlab_v1), S (the saved project) is unchanged by it.
//      ABD2 (2026-11-10): the slab at its skew in plan (L along the roadway at θ; far end parallel to the abutment or square to the
//      roadway) and the shelf (b_S x h_S) under the slab bottom, conventional / semi-integral / integral.
//   2. Drawings: for 9 projects (spread / pile footing, slab on / off, shelf / deck support, skew, water, semi-integral, integral) every
//      sheet is built (the three of ABDW, then the ABD2 detail sheets that apply: approach slab and shelf, seat, joint / pile embedment,
//      wingwall, general notes; numbered N OF M), fits its sheet, the DXF passes SharedDxf.validate, and no text of a sheet's drawing
//      overlaps another text (tests/engine/overlap.mjs textOverlaps, the Steel Bridge app's check; title block apart).
//      ABEL (2026-11-10): the same projects again with a beam seat elevation (panel I-1): the "EL." marks stay clear of every other text.
//      ABSS (2026-11-10): the engineer's case e = 10 in, d_sh = 30 in, t = 15 in (and d_sh < t): also no text of sheet 1 crossed by a dimension (without the EL. marks; with them the sheet drops to 3/16" and the seat dimensions crowd, as before).
//      ABEL2 (2026-11-10): and again with the bearing height, girder + haunch + deck and pile length (top of bearing / deck, pile tips).
//      LDRA / LDRO / DIM16 (2026-12-08, the Steel Bridge drawing upgrades): every callout leader (layer AB-LEADER) ends at the part in a filled
//      (opaque SOLID) arrowhead, every dimension has arrowheads (style SDA…), no leader starts in or crosses a text, and the dimensions are
//      written to 1/16 in (SharedDxf.fmtFtIn16).
//   4. (run before 3) SFIL (2026-12-08): the section fills, per browser key abutcalc_dwgFill_v1 (default Color): Off adds nothing; Color, Hatch and
//      Color + hatch add only background entities (every other entity of every sheet as Off), on sheets 1 and 3 (and the detail sections), none
//      on the footing plan; the fill triangles add up to their polygons; DXF valid.
//   3. The Drawings tab opens, previews, picks a sheet (per-browser key abutcalc_dwgSheet_v1, not in S), "Download DXF" saves a valid file;
//      no horizontal scroll at 390 px; no console errors.
//   node tests/smoke/abutment-drawings.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { openPage, REPO } from '../lib.mjs';
import { textOverlaps, describe, textLineHits, describeHit, textBoxes, segHitsPoly } from '../engine/overlap.mjs';

const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(REPO, 'shared/dxf.js'), 'utf8'), ctx); const X = ctx.window.SharedDxf;
let fails = 0; const check = (ok, m) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); if (!ok) fails++; };
const FILE = path.join(REPO, 'abutment_calculator.html');
const ready = p => p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
// run setup on a copy of S, give back the result of probe, restore S
const withCase = (p, setup, probe) => p.evaluate(([su, pr]) => { const st = JSON.parse(JSON.stringify(S));
  try { eval('(' + su + ')')(); if (typeof migrate === 'function') migrate(); recalcAll(); return eval('(' + pr + ')')(); }
  catch (e) { return { err: String(e && e.stack || e) }; }
  finally { Object.keys(S).forEach(k => delete S[k]); Object.assign(S, st); recalcAll(); } }, [setup.toString(), probe.toString()]);

console.log('1. 3D view: the approach slab');
{ const o = await openPage(FILE, { vw: 1400, vh: 1000 }), p = o.p; await ready(p);
  await p.evaluate(() => activateTab('tab-3d')); await p.waitForFunction(() => typeof D3 !== 'undefined' && D3.group, null, { timeout: 30000 });
  const slabMeshes = () => { const out = []; D3.group.children.forEach(c => { if (c.isMesh && c.material && c.material.color && c.material.color.getHex() === 0xcfd8dc) { c.geometry.computeBoundingBox(); out.push(c.geometry.boundingBox.max.y); } }); return out; };
  const pr = `() => { build3D(window.LAST_R); const m = (${slabMeshes.toString()})(); const cb = document.querySelector('input[data-d3tog="ap"]'); renderTab3D(window.LAST_R);
    const g = S.geom, top = S.iab.type === 'integral' ? +S.iab.hc + +S.iab.hd : +g.tf + +g.hstem + +g.hbw; return { n: m.length, ymax: m.length ? Math.max(...m) : null, top, dis: cb && cb.disabled, have: !!cb }; }`;
  const off = await withCase(p, () => { S.apSlab.on = false; }, pr);
  check(!off.err && off.have && off.n === 0 && off.dis === true, `slab off: no slab mesh, toggle present and disabled (${JSON.stringify(off)})`);
  const leg = await withCase(p, () => { S.apSlab.on = true; S.apSlab.qEq = 1.5; }, pr);
  check(!leg.err && leg.n === 0 && leg.dis === true, `equivalent dead load only: no slab mesh, toggle disabled (${JSON.stringify(leg)})`);
  for (const [nm, su] of [['conventional', () => { S.apSlab.on = true; }], ['conventional, deck support, 30° skew', () => { S.apSlab.on = true; S.apSlab.sup = 'deck'; S.geom.skew = 30; }],
    ['semi-integral', () => { S.iab.type = 'semi'; S.apSlab.on = true; }], ['integral', () => { S.iab.type = 'integral'; S.apSlab.on = true; }]]) {
    const r = await withCase(p, su, pr);
    check(!r.err && r.n === 1 && Math.abs(r.ymax - r.top) < 1e-6 && r.dis === false, `${nm}: one slab, its top at the top of the wall ${r.top} ft (${JSON.stringify(r)})`);
  }
  // ABD2: the slab at its skew (edges along the roadway at θ; far end parallel to the abutment or square to the roadway) on the shelf
  const geo = `() => { build3D(window.LAST_R); const P = window.LAST_R.ap, out = { slab: null, shelf: null };
    D3.group.children.forEach(c => { if (!c.isMesh || !c.material || !c.material.color) return; const h = c.material.color.getHex(); c.geometry.computeBoundingBox(); const b = c.geometry.boundingBox;
      const e = { x: b.max.x - b.min.x, z: b.max.z - b.min.z, y0: b.min.y, y1: b.max.y };
      if (h === 0xcfd8dc) out.slab = e; if (h === 0xb5b5a6) out.shelf = e; });
    return { ...out, L: P.L, Lw: P.Lw, W: P.W, th: P.th, rule: P.rule, t: P.t, bS: P.bS, hS: P.hS, Lab: +S.geom.Lab }; }`;
  for (const [nm, su] of [['conventional 0°', () => { S.apSlab.on = true; S.geom.skew = 0; }], ['conventional 30°, far end follows', () => { S.apSlab.on = true; S.geom.skew = 30; }],
    ['conventional 30°, far end square', () => { S.apSlab.on = true; S.geom.skew = 30; S.apSlab.skew = 'square'; }], ['semi-integral 30°', () => { S.iab.type = 'semi'; S.apSlab.on = true; S.geom.skew = 30; }],
    ['integral 20°', () => { S.iab.type = 'integral'; S.apSlab.on = true; S.geom.skew = 20; }]]) {
    const r = await withCase(p, su, geo); if (r.err) { check(false, `${nm}: ${r.err}`); continue; }
    const c = Math.cos(r.th * Math.PI / 180), sn = Math.sin(r.th * Math.PI / 180), xr = r.rule === 'square' ? (r.L + r.Lw * sn) * c : r.L * c, zr = r.Lw + r.L * sn;   // square: the longest side L + W tan θ ends inside the span of the shortest
    const ok = r.slab && Math.abs(r.slab.x - xr) < 1e-6 && Math.abs(r.slab.z - zr) < 1e-6 && r.shelf && Math.abs(r.shelf.x - r.bS / 12) < 1e-6 && Math.abs(r.shelf.z - Math.min(r.Lw, r.Lab)) < 1e-6
      && Math.abs(r.shelf.y1 - r.slab.y0) < 1e-6 && Math.abs(r.shelf.y1 - r.shelf.y0 - r.hS / 12) < 1e-6;
    check(ok, `${nm}: slab ${r.slab && r.slab.x.toFixed(3)} x ${r.slab && r.slab.z.toFixed(3)} ft in plan (expected ${xr.toFixed(3)} x ${zr.toFixed(3)}: L ${r.L} along the roadway at θ ${r.th}°, ${r.rule}), shelf ${r.bS} in x ${r.hS} in under the slab bottom along ${Math.min(r.Lw, r.Lab).toFixed(2)} ft`);
  }
  const hid = await p.evaluate(() => { const s0 = JSON.stringify(S); S.apSlab.on = true; recalcAll(); renderTab3D(window.LAST_R);
    const cb = document.querySelector('input[data-d3tog="ap"]'); cb.checked = false; cb.dispatchEvent(new Event('change'));
    const color = c => c.isMesh && c.material && c.material.color && c.material.color.getHex() === 0xcfd8dc, n1 = D3.group.children.filter(color).length, key = localStorage.getItem('abutcalc_d3ApSlab_v1');
    const inS = JSON.stringify(S.ui.d3Tog).includes('"ap"'); cb.checked = true; cb.dispatchEvent(new Event('change')); const n2 = D3.group.children.filter(color).length;
    S.apSlab.on = JSON.parse(s0).apSlab.on; recalcAll(); return { n1, n2, key, inS, key2: localStorage.getItem('abutcalc_d3ApSlab_v1') }; });
  check(hid.n1 === 0 && hid.n2 === 1 && hid.key === '0' && hid.key2 === '1' && !hid.inS, `layer toggle hides / shows the slab; per-browser key, not in S.ui.d3Tog (${JSON.stringify(hid)})`);
  check(!o.errs.length, `console errors: ${o.errs.length} ${o.errs.slice(0, 3).join(' | ')}`);
  await o.b.close(); }

console.log('2. Drawings: sheets, DXF validity, no overlapping text');
{ const o = await openPage(FILE, { vw: 1400, vh: 1000 }), p = o.p; await ready(p);
  const cases = {
    'default (spread footing)': () => {}, 'approach slab': () => { S.apSlab.on = true; }, 'pile footing + slab': () => { S.apSlab.on = true; S.fnd.branch = 'pile'; },
    'pile footing, 30° skew, no wings': () => { S.fnd.branch = 'pile'; S.geom.skew = 30; S.wing.on = false; },
    'slab on the deck, 25° skew, far end on soil': () => { S.apSlab.on = true; S.apSlab.sup = 'deck'; S.geom.skew = 25; S.apSlab.far = 'soil'; },
    'water table, in-line wings': () => { S.geom.hw = 6; S.wing.orient = 'inline'; }, 'pile footing, one pile omitted': () => { S.fnd.branch = 'pile'; recalcAll(); S.piles.coords[3].active = false; },
    'stem shelf: backwall offset e = 10 in + slab (ABSH)': () => { S.apSlab.on = true; S.apSlab.t = 0.75; S.geom.tbw = 2; S.geom.tst = 5.5; S.geom.tsb = 5.5; S.geom.bwOff = 10; S.geom.shD = 9; },
    'stem shelf d_sh 30 in > slab t 15 in, e = 10 in (ABSS)': () => { S.apSlab.on = true; S.apSlab.t = 1.25; S.geom.bwOff = 10; S.geom.shD = 30; },
    'stem shelf d_sh 12 in < slab t 15 in, e = 10 in (ABSS)': () => { S.apSlab.on = true; S.apSlab.t = 1.25; S.geom.bwOff = 10; S.geom.shD = 12; },
    'stem shelf, no slab, pile footing (ABSH)': () => { S.fnd.branch = 'pile'; S.geom.bwOff = 8; S.geom.shD = 12; },
    'semi-integral + slab': () => { S.iab.type = 'semi'; S.apSlab.on = true; }, 'integral + slab': () => { S.iab.type = 'integral'; S.apSlab.on = true; } };
  const base = { ...cases };
  // ABEL (2026-11-10): every case again with a beam seat elevation (the EL. marks on the section and detail sheets), plus water in front and D_f
  for (const [nm, su] of Object.entries({ ...cases, 'water both sides, passive D_f': () => { S.geom.hw = 6; S.geom.hwFr = 2; S.fnd.usePassive = true; } }))
    cases[nm + ', seat El. 52.00'] = eval('() => { (' + su.toString() + ')(); S.geom.elSeat = 52; }');   // a source text: withCase sends it to the page
  // ABEL2 (2026-11-10): the base cases again with the display-only bearing height 6 in, girder 54 + haunch 2 + deck 8 in and 40 ft piles (top of
  // bearing, top of deck, pile tips and pile heads marked on the section, seat and joint sheets)
  for (const [nm, su] of Object.entries(base))
    cases[nm + ', seat El. 52.00 + bearing, deck, pile length'] = eval('() => { (' + su.toString() + ')(); S.geom.elSeat = 52; S.geom.elBrgH = 6; S.geom.elGird = 54; S.geom.elHaunch = 2; S.geom.elDeck = 8; S.piles.elLpile = 40; }');
  let n = 0; const st = { ld: 0, dims: 0 };
  for (const [nm, su] of Object.entries(cases)) {
    const r = await withCase(p, su, () => { const B = abdwBuild(window.LAST_R), t = B.D.toDXF({ ltscale: 1 }), G = B.G;
      // ABD2: the sheets expected from the inputs (the first four always; then the detail sheets that apply)
      const want = ['sec', 'plan', 'elev', 'bars'].concat(G.ap ? ['apslab'] : [], G.integ ? [] : ['seat'], ['joint'], S.wing.on && window.LAST_R.wing ? ['wing'] : [], ['notes']);
      return { fmt16: B.D.fmt === SharedDxf.fmtFtIn16, valid: SharedDxf.validate(t), want, sheetNo: B.S.map(s => s.sheetEnt.s), sheets: B.S.map(s => ({ id: s.id, k: s.k, over: s.over, E: B.D.E.slice(s.i0, s.iC) })) }; });
    if (r.err) { check(false, `${nm}: ${r.err}`); continue; }
    const ids = r.sheets.map(s => s.id).join(',');
    check(r.valid.ok && ids === r.want.join(',') && r.sheetNo.every((t, j) => t === `${j + 1} OF ${r.sheets.length}`), `${nm}: ${r.sheets.length} sheets (${r.sheets.map(s => s.id + ' 1:' + s.k).join(', ')}), expected ${r.want.join(',')}, numbered N OF ${r.sheets.length}, DXF valid${r.valid.ok ? '' : ': ' + r.valid.errors.slice(0, 3).join('; ')}`);
    for (const s of r.sheets) { const ov = textOverlaps({ E: s.E }, X); n++;
      check(!s.over && ov.length === 0, `${nm}, ${s.id}: fits the sheet, ${ov.length} text overlaps${ov.length ? ': ' + ov.slice(0, 4).map(describe).join(' | ') : ''}`);
      // ABSS (engineer report 2026-11-10): on the stem-shelf section, no text crossed by a dimension (the BEARING label, D_SH, E, the step)
      if (/ABSS/.test(nm) && !/seat El/.test(nm) && s.id === 'sec') { const hd = textLineHits({ E: s.E }, X).filter(q => /^DIM/.test(q.e)); n++;
        check(hd.length === 0, `${nm}, sec: ${hd.length} texts crossed by a dimension${hd.length ? ': ' + hd.slice(0, 3).map(describeHit).join(' | ') : ''}`); }
      // LDRA / LDRO (2026-12-08)
      const ld = s.E.filter(e => e.t === 'LINE' && /LEADER$/.test(e.l)), ar = s.E.filter(e => e.t === 'SOLID' && e.op), TB = textBoxes({ E: s.E }, X), dims = s.E.filter(e => e.t === 'DIM');
      const tipOk = ar.every(a => ld.some(e => Math.hypot(e.pts[0][0] - a.pts[0][0], e.pts[0][1] - a.pts[0][1]) < 1e-9));
      const cross = []; ld.forEach(e => TB.forEach(b => { if (segHitsPoly(b.poly, e.pts)) cross.push(`"${b.s}" by the leader at (${e.pts[0].map(v => v.toFixed(0))})`); }));
      st.ld += ld.length / 2; st.dims += dims.length;
      check(ar.length * 2 === ld.length && tipOk && dims.every(d => d.ar === 1) && cross.length === 0, `${nm}, ${s.id}: ${ld.length / 2} leaders, ${ar.length} arrowheads at their tips; ${dims.length} dimensions with arrowheads; ${cross.length} texts crossed by a leader${cross.length ? ': ' + cross.slice(0, 3).join(' | ') : ''}`); }
    check(r.fmt16, `${nm}: dimensions to 1/16 in (fmtFtIn16)`);
  }
  console.log(`       ${n} sheet drawings checked; ${st.ld} leaders, ${st.dims} dimensions (LDRA / LDRO)`); check(st.ld > 500 && st.dims > 500, 'leaders and dimensions checked');
  check(!o.errs.length, `console errors: ${o.errs.length} ${o.errs.slice(0, 3).join(' | ')}`);
  await o.b.close(); }

console.log('4. Section fills (SFIL, 2026-12-08): Off / Color / Hatch / Color + hatch');
{ const o = await openPage(FILE, { vw: 1400, vh: 1000 }), p = o.p; await ready(p);
  const fcases = { 'default (spread footing)': () => {}, 'pile footing + slab': () => { S.apSlab.on = true; S.fnd.branch = 'pile'; },
    'stem shelf e = 10 in + slab': () => { S.apSlab.on = true; S.geom.bwOff = 10; S.geom.shD = 30; S.apSlab.t = 1.25; }, 'semi-integral + slab': () => { S.iab.type = 'semi'; S.apSlab.on = true; },
    'integral + slab': () => { S.iab.type = 'integral'; S.apSlab.on = true; } };
  const area = P => Math.abs(P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
  for (const [nm, su] of Object.entries(fcases)) {
    const r = await withCase(p, su, () => { const out = {};
      for (const m of ['off', 'color', 'hatch', 'both']) { localStorage.setItem('abutcalc_dwgFill_v1', m); const B = abdwBuild(window.LAST_R);
        out[m] = { valid: SharedDxf.validate(B.D.toDXF({ ltscale: 1 })).ok, layers: Object.keys(B.D.L), sheets: B.S.map(s => ({ id: s.id, k: s.k, E: B.D.E.slice(s.i0, s.iC) })) }; }
      localStorage.removeItem('abutcalc_dwgFill_v1'); out.def = abdwFillMode(); return out; });
    if (r.err) { check(false, `${nm}: ${r.err}`); continue; }
    const strip = E => JSON.stringify(E.filter(e => !e.bg)), off = r.off;
    check(off.valid && !off.layers.some(l => /-(FILL|HATCH)$/.test(l)) && off.sheets.every(s => s.E.every(e => !e.bg)), `${nm}: Off: no fill layer, no background entity`);
    for (const m of ['color', 'hatch', 'both']) { const R = r[m];
      const same = R.sheets.length === off.sheets.length && R.sheets.every((s, i) => s.id === off.sheets[i].id && s.k === off.sheets[i].k && strip(s.E) === strip(off.sheets[i].E));
      const fill = R.sheets.map(s => ({ id: s.id, f: s.E.filter(e => e.bg && /-FILL$/.test(e.l)).length, h: s.E.filter(e => e.bg && /-HATCH$/.test(e.l)).length }));
      const secs = fill.filter(q => q.id === 'sec' || q.id === 'bars'), plan = fill.filter(q => q.id === 'plan' || q.id === 'elev').reduce((a, q) => ({ f: a.f + q.f, h: a.h + q.h }), { f: 0, h: 0 });
      const wantF = m !== 'hatch', wantH = m !== 'color';
      // each fill polygon: its triangles' areas add up to the polygon carried for the preview
      let areaOk = true; R.sheets.forEach(s => { let P = null, sum = 0; const flush = () => { if (P && Math.abs(sum - area(P)) > 1e-6 * Math.max(1, area(P))) areaOk = false; };
        s.E.filter(e => e.bg && e.t === 'SOLID').forEach(e => { if (e.pp) { flush(); P = e.pp; sum = 0; } sum += area(e.pts); }); flush(); });
      const ops = R.sheets.flatMap(s => s.E.filter(e => e.bg && e.t === 'SOLID').map(e => e.fo));
      check(R.valid && same && secs.every(q => (q.f > 0) === wantF && (q.h > 0) === wantH) && plan.f + plan.h === 0 && areaOk && ops.every(v => v === (m === 'both' ? 0.3 : 0.5)),
        `${nm}: ${m}: every other entity as Off (same sheets and scales); fills ${secs.map(q => q.id + ' ' + q.f + ' / ' + q.h).join(', ')}; plan none; areas add up; opacity ${[...new Set(ops)].join()}; DXF valid`);
    }
    check(r.def === 'color', `${nm}: default Color (${r.def})`);
  }
  check(!o.errs.length, `console errors: ${o.errs.length} ${o.errs.slice(0, 3).join(' | ')}`);
  await o.b.close(); }

console.log('5. ABDW3 (2026-12-23): front elevation, H-pile symbols, dimensions and bars that a comment had disabled, fills of the cut-off details');
{ const o = await openPage(FILE, { vw: 1400, vh: 1000 }), p = o.p; await ready(p);
  const get = () => { const B = abdwBuild(window.LAST_R), G = B.G, out = { G: { yTop: G.yTop, ySeat: G.ySeat, tf: G.tf, Lab: G.Lab, Lftg: G.Lftg, tbw: G.tbw, a: G.xbwF - G.xBrg, np: G.piles.length, pad: G.padH }, nb: (window.LAST_R.beamPos || beamPositions()).length, sk: iabSect(hpAuto(S.piles)), seat: SharedDxf.str };
    delete out.seat; B.S.forEach(s => { out[s.id] = { k: s.k, E: B.D.E.slice(s.i0, s.iC) }; }); return out; };
  const L = e => Math.abs(e.pts[1][0] - e.pts[0][0]), near = (a, b) => Math.abs(a - b) < 1e-6;
  const r = await withCase(p, () => { S.fnd.branch = 'pile'; S.apSlab.on = true; }, get);
  if (r.err) check(false, r.err); else {
    for (const id of ['sec', 'seat']) { const d = r[id].E.filter(e => e.t === 'DIM').map(L); check(d.some(v => near(v, r.G.tbw)) && d.some(v => near(v, r.G.a)), `${id}: the backwall thickness ${r.G.tbw} in and bearing to backwall ${r.G.a} in are dimensioned`); }
    const cy = r.bars.E.filter(e => e.t === 'CIRCLE' && /REBAR$/.test(e.l)).length, tx = r.bars.E.some(e => e.t === 'TEXT' && /^P3 /.test(e.s));
    const lines = r.bars.E.filter(e => e.t === 'LINE' && /REBAR$/.test(e.l) && near(e.pts[0][1], e.pts[1][1]) && L(e) > 50 && L(e) < 60);   // P1 and P3 along the 60 in of slab shown
    check(tx && lines.length === 2 && cy > 0, `bars: the P3 callout has its bars drawn (${lines.length} slab bar lines: P1 bottom, P3 top)`);
    const hp = r.plan.E.filter(e => /-PILE$/.test(e.l) && (e.pts || []).length === 12), w = hp.map(e => { const x = e.pts.map(q => q[0]), y = e.pts.map(q => q[1]); return [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)]; });
    check(hp.length === r.G.np && w.every(q => near(q[0], r.sk.d) && near(q[1], r.sk.bf)), `plan: ${hp.length} H-pile symbols, d ${r.sk.d} in along the abutment x b_f ${r.sk.bf} in (weak axis)`);
    for (const id of ['seat', 'joint', 'apslab']) check(r[id].E.some(e => e.bg && /CONC-FILL$/.test(e.l)), `${id}: the cut-off concrete is filled`);
    const E = r.elev.E, g = E.filter(e => e.t === 'TEXT' && /^G\d+$/.test(e.s)).length, dl = E.filter(e => e.t === 'DIM').map(e => Math.max(L(e), Math.abs(e.pts[1][1] - e.pts[0][1])));
    check(g === r.nb && dl.some(v => near(v, r.G.Lab)) && dl.some(v => near(v, r.G.yTop)) && dl.some(v => near(v, r.G.ySeat - r.G.tf)) && !E.some(e => e.bg), `elevation: ${g} girder lines; L_ab, the wall height and the stem height dimensioned; no fill`);
  }
  // hand check of the default project: 44 ft abutment, 6 girders at 8 ft: ends 2 ft, G1 at -20 ft
  const q = await withCase(p, () => {}, get), xs = q.elev.E.filter(e => e.t === 'TEXT' && /^G\d+$/.test(e.s)).map(e => e.pts[0][0]);
  check(xs.length === 6 && xs.slice(1).every((x, i) => near(x - xs[i], 96)), `elevation, default project: 6 girder lines at 8'-0"`);
  const wall = q.seat.E.filter(e => /AB-CONC$/.test(e.l) && (e.pts || []).length > 2); check(wall.length === 2, `seat detail, conventional: ${wall.length} concrete polylines: the wall outline and its break line (no second outline across the backwall at the bearing top)`);
  check(!o.errs.length, `console errors: ${o.errs.length}`); await o.b.close(); }

console.log('3. The Drawings tab');
for (const vw of [1440, 390]) {
  const o = await openPage(FILE, { vw, vh: 900 }), p = o.p; await ready(p);
  const s0 = await p.evaluate(() => JSON.stringify(S));
  await p.click('#tabbar .tab[data-tab="tab-dwg"]'); await p.waitForSelector('#abdwSheet .sdx-view, .abdwBox svg', { timeout: 30000 }).catch(() => {});
  const a = await p.evaluate(() => ({ svg: !!document.querySelector('.abdwBox svg'), n: document.querySelectorAll('#abdwSheet option').length, nb: ABDW.B.S.length, tab: S.ui.tab, on: ABDW.on }));
  check(a.svg && a.n === a.nb && a.n >= 6 && a.on && a.tab !== 'tab-dwg', `${vw} px: preview shown, ${a.n} sheets in the list, the tab not stored in S.ui.tab (${JSON.stringify(a)})`);
  await p.selectOption('#abdwSheet', 'plan');
  const b = await p.evaluate(() => ({ cur: ABDW.cur, key: localStorage.getItem('abutcalc_dwgSheet_v1'), head: document.querySelector('.abdwHead').textContent, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  check(b.cur === 'plan' && b.key === 'plan' && /FOOTING PLAN/.test(b.head), `${vw} px: sheet picked and kept per browser (${b.head})`);
  check(b.sw <= b.cw, `${vw} px: no horizontal page scroll (${b.sw} <= ${b.cw})`);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#abdwDxf')]);
  const f = await dl.path(), txt = fs.readFileSync(f, 'utf8'), v = X.validate(txt);
  check(v.ok && /ABUTMENT SECTION/.test(txt) && /_abutment_sheets\.dxf$/.test(dl.suggestedFilename()), `${vw} px: Download DXF: ${dl.suggestedFilename()}, ${txt.length} chars, valid ${v.ok}`);
  const s1 = await p.evaluate(() => JSON.stringify(S));
  check(s0 === s1, `${vw} px: the project (S) unchanged by the Drawings tab`);
  await p.click('#tabbar .tab[data-tab="tab-loads"]');
  const c = await p.evaluate(() => ({ on: ABDW.on, act: document.querySelector('#tabpages .tabpage.active').id }));
  check(!c.on && c.act === 'tab-loads', `${vw} px: back to Tab 1 (${JSON.stringify(c)})`);
  check(!o.errs.length, `${vw} px: console errors: ${o.errs.length} ${o.errs.slice(0, 3).join(' | ')}`);
  await o.b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
