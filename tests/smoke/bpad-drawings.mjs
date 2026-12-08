#!/usr/bin/env node
// Base Plate & Anchor Designer, Drawings tab (BPDW2, 2026-12-08; display and export only, nothing here checks a computed result):
//   1. every dimension carries the filled arrowheads (LDRA: DIM entities flagged ar, style SDA<k>) and every callout leader an opaque
//      SOLID arrowhead at its tip; dimension texts to the nearest 1/16 in (DIM16: no decimal inches in a dimension text);
//   2. no callout leader (layer BP-LEADER) starts in or crosses a text (LDRO), in five layouts (default; bolt circle; circular pier;
//      HSS round column on a circular plate, eight anchors, clamped stand-off; a wider plate and pedestal);
//   3. section fills (SFIL): 'color' (default) puts bg SOLIDs on BP-CONCRETE-FILL / BP-GROUT-FILL / BP-PLATE-FILL of sheets 2 and 3;
//      'off' (key bpad_dwgFill_v1) none, and then the sheets equal the colour sheets minus those SOLIDs;
//   4. sheet selection (SBSEL as Steel Bridge): tick sheets 1 and 3 -> "Print selected (2)" prints exactly those two pages; the
//      selection survives a redraw; Download DXF of selected writes only those sheets' entities (valid DXF, titles of 1 and 3 only);
//      the full-set DXF is the same text before and after a selection;
//   5. no console errors.
//   node tests/smoke/bpad-drawings.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForTimeout(1200);

const LAYOUTS = {
  default: '',
  boltCircle: 'S.anchor.pattern="circle"; S.anchor.nCircle=6; S.anchor.BC=14;',
  circPier: 'S.conc.shape="circle"; S.conc.D=36;',
  roundCol: 'S.col.shapeType="HSS"; S.col.shape="HSS8.625 (round)"; S.plate.shape="circle"; S.plate.D=20; S.anchor.pattern="circle"; S.anchor.nCircle=8; S.anchor.BC=15; S.standoff=Object.assign({}, S.standoff, { type: "clamp", z: 2 }); S.grout.present=false;',
  wide: 'S.plate.B=24; S.plate.N=24; S.conc.Bx=40; S.conc.By=40;',
};
for (const [name, js] of Object.entries(LAYOUTS)) {
  const r = await p.evaluate(js => {
    const keep = JSON.stringify(S); try { eval(js); validateInputs(); CC = computeAll();
      if (VALIDATION.blockers && VALIDATION.blockers.length) return { err: VALIDATION.blockers.map(e => e.msg).join(' | ') };
      const B = bpdwBuild(), E = B.D.E;
      /* text boxes (as SharedDxf bbox: 0.9 h per character), shrunk 5 % so a leader that only touches a box corner is not counted */
      const boxes = E.filter(e => e.t === 'TEXT').map(e => { const w = e.s.length * e.hh * 0.9, rr = (e.rot || 0) * Math.PI / 180, sh = e.j === 2 ? -w : e.j === 1 ? -w / 2 : 0,
        c = Math.cos(rr), s = Math.sin(rr), x0 = e.pts[0][0] + sh * c, y0 = e.pts[0][1] + sh * s, P = [[x0, y0], [x0 + w * c, y0 + w * s], [x0 + w * c - e.hh * s, y0 + w * s + e.hh * c], [x0 - e.hh * s, y0 + e.hh * c]];
        const cx = P.reduce((a, q) => a + q[0], 0) / 4, cy = P.reduce((a, q) => a + q[1], 0) / 4; return { s: e.s, P: P.map(q => [cx + (q[0] - cx) * 0.95, cy + (q[1] - cy) * 0.95]) }; });
      const inP = (x, y, P) => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const a = P[i], q = P[j]; if ((a[1] > y) !== (q[1] > y) && x < (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
      const X = (p1, p2, p3, p4) => { const d = (a, q, r) => (q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0]); return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0; };
      const bad = [];
      E.forEach(e => { if (e.t !== 'LINE' || !/LEADER$/.test(e.l)) return; const [a, q] = e.pts;
        boxes.forEach(bx => { const hit = inP(a[0], a[1], bx.P) || [0, 1, 2, 3].some(i => X(a, q, bx.P[i], bx.P[(i + 1) % 4])); if (hit) bad.push(bx.s); }); });
      const leaders = E.filter(e => e.t === 'LINE' && /LEADER$/.test(e.l)).length, arrows = E.filter(e => e.t === 'SOLID' && e.op && /LEADER$/.test(e.l)).length;
      const dims = E.filter(e => e.t === 'DIM'), dimsAr = dims.filter(e => e.ar && /^SDA/.test(e.ds)).length, dec = dims.filter(e => /\d\.\d+"/.test(e.s)).map(e => e.s);
      return { bad, leaders, arrows, dims: dims.length, dimsAr, dec };
    } finally { Object.assign(S, JSON.parse(keep)); validateInputs(); CC = computeAll(); }
  }, js);
  if (r.err) { ok(false, name + ': input blocked: ' + r.err); continue; }
  ok(r.bad.length === 0, `${name}: no leader starts in or crosses a text (${r.leaders} leader lines)${r.bad.length ? ': ' + r.bad.join(' | ') : ''}`);
  ok(r.arrows >= 2, `${name}: leader arrowheads (${r.arrows})`);
  ok(r.dims > 0 && r.dimsAr === r.dims, `${name}: every dimension with arrowheads (${r.dimsAr} of ${r.dims})`);
  ok(r.dec.length === 0, `${name}: dimension texts to 1/16 in${r.dec.length ? ': ' + r.dec.join(', ') : ''}`);
}

/* 3. fills */
const fl = await p.evaluate(() => {
  const cnt = B => { const o = {}; B.D.E.forEach(e => { if (e.bg) o[e.l] = (o[e.l] || 0) + 1; }); return o; };
  localStorage.removeItem('bpad_dwgFill_v1'); const B1 = bpdwBuild();
  localStorage.setItem('bpad_dwgFill_v1', 'off'); const B0 = bpdwBuild(); localStorage.removeItem('bpad_dwgFill_v1');
  const strip = B => JSON.stringify(B.D.E.filter(e => !e.bg).map(e => [e.t, e.l, e.s || '', e.pts.map(q => q.map(v => +v.toFixed(6)))]));
  const sheetsWith = B => B.S.filter(s => B.D.E.slice(s.i0, s.i1).some(e => e.bg)).map(s => s.id);
  return { on: cnt(B1), off: cnt(B0), same: strip(B1) === strip(B0), sheets: sheetsWith(B1) };
});
ok(fl.on['BP-CONCRETE-FILL'] >= 3 && fl.on['BP-GROUT-FILL'] >= 3 && fl.on['BP-PLATE-FILL'] >= 3, 'fills on by default: ' + JSON.stringify(fl.on));
ok(Object.keys(fl.off).length === 0, 'fills off: no bg entity');
ok(fl.same, 'fills off = fills on minus the fill SOLIDs');
ok(JSON.stringify(fl.sheets) === '["sec","detail"]', 'fills on sheets 2 and 3 only: ' + fl.sheets.join(', '));

/* 4. selection */
await p.evaluate(() => { S.ui.tab = 'tabDrawings'; buildTabs(); });
await p.waitForSelector('#bpdwPrintSel');
const full0 = await p.evaluate(() => BPDW.B.D.toDXF({ ltscale: 1, insunits: 1 }));
ok(await p.$eval('#bpdwPrintSel', e => e.disabled), 'Print selected disabled with nothing ticked');
await p.check('input[data-bpsel="plan"]'); await p.check('input[data-bpsel="detail"]');
ok((await p.textContent('#bpdwPrintSel')).includes('(2)'), 'Print selected (2)');
const printed = await p.evaluate(() => { let got = null; const keep = SharedDxf.printSheets; SharedDxf.printSheets = items => { got = items.map(i => i.title); }; document.querySelector('#bpdwPrintSel').click(); SharedDxf.printSheets = keep; return got; });
ok(JSON.stringify(printed) === JSON.stringify(['BASE PLATE PLAN', 'ANCHOR DETAIL AND SCHEDULES']), 'printed exactly the ticked sheets in order: ' + JSON.stringify(printed));
const sub = await p.evaluate(() => { let got = null; const keep = SharedDxf.download; SharedDxf.download = (t, n) => { got = { t, n }; }; document.querySelector('#bpdwDxfSel').click(); SharedDxf.download = keep; return { n: got && got.n, ok: got && SharedDxf.validate(got.t).ok, plan: got && got.t.includes('BASE PLATE PLAN'), sec: got && /\n2 OF 4\r?\n/.test(got.t), one: got && /\n1 OF 4\r?\n/.test(got.t), three: got && /\n3 OF 4\r?\n/.test(got.t), det: got && got.t.includes('ANCHOR DETAIL AND SCHEDULES'), notes: got && got.t.includes('GENERAL NOTES AND DESIGN LOADS'), len: got && got.t.length }; });
ok(sub.ok && sub.plan && sub.det && sub.one && sub.three && !sub.sec && !sub.notes && /_sheets_1_3\.dxf$/.test(sub.n), 'DXF of selected: valid, sheets 1 and 3 only (' + sub.n + ', ' + sub.len + ' chars)');
await p.evaluate(() => buildOutput());
await p.waitForSelector('#bpdwPrintSel');
ok((await p.textContent('#bpdwPrintSel')).includes('(2)') && await p.isChecked('input[data-bpsel="detail"]'), 'selection kept across a redraw');
await p.fill('#bpdwRng', '2-4'); await p.click('#bpdwRngGo');
ok((await p.textContent('#bpdwPrintSel')).includes('(4)'), 'range 2-4 added: 4 ticked');
await p.click('#bpdwSelNone');
ok((await p.textContent('#bpdwPrintSel')).includes('(0)'), 'None: 0 ticked');
const full1 = await p.evaluate(() => BPDW.B.D.toDXF({ ltscale: 1, insunits: 1 }));
ok(full0 === full1, 'full-set DXF unchanged by the selection');
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
