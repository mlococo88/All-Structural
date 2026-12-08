#!/usr/bin/env node
// Section Property Calculator, Drawings tab (SPDW2, 2026-12-08; display and export only, nothing here checks a computed result):
//   1. every dimension carries the filled arrowheads (LDRA: DIM entities flagged ar, style SDA<k>) and every part-label leader an opaque
//      SOLID arrowhead at its tip (the part's centroid); the overall dimensions to the nearest 1/16 in (DIM16: no decimal inches), the
//      centroid dimensions (C LEFT, C BOTTOM) the tool's decimal value; in mm the dimensions as the tool shows lengths;
//   2. no leader (lines on SPC-TEXT) starts in or crosses a text or a dimension text (LDRO), in nine layouts (default; welded girder;
//      concrete with a hole and a channel; HSS + plate; single angle (principal axes turned); 2L; star angle; 14 small plates; 12 plates
//      in a row: a long label column on a shallow section);
//   3. section fills (SFIL): 'color' (default) puts bg SOLIDs on SPC-PARTS-FILL / SPC-PARTS-N-FILL of sheet 1 only, the holes and voids
//      left open (no fill band's centre lies in a hole); 'off' (key spc_dwgFill_v1) none, and then the sheets equal the colour sheets minus
//      those SOLIDs;
//   4. sheet selection (SBSEL as Steel Bridge): tick sheet 2 -> "Print selected (1)" prints exactly it; the selection survives a redraw;
//      Download DXF of selected writes only that sheet's entities (valid DXF); a range; None; the full-set DXF is the same text before and
//      after a selection;
//   5. no console errors.
//   node tests/smoke/spc-drawings.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { b, p, errs } = await openPage(path.join(REPO, 'Section Property Calculator.html'));
await p.waitForFunction(() => window.SPCUI && window.SPCUI.res, null, { timeout: 30000 });
await p.evaluate(() => { try { localStorage.removeItem('spc_dwgFill_v1'); } catch (e) { } });

const T = "(q => newPart(q.type, q.p, q.x, q.y, { rot: q.rot, mir: q.mir }))";
const LAYOUTS = {
  default: '',
  girder: "M.parts=[newPart('plate',{b:16,t:1},0,18.5),newPart('plate',{b:0.5,t:36},0,0),newPart('plate',{b:16,t:1},0,-18.5)];",
  concHole: "M.parts=[Object.assign(newPart('plate',{b:10,t:10},0,0),{n:0.125}),Object.assign(newPart('round',{d:2},0,2),{hole:true}),newPart('shape',{fam:'C',name:'C10X15.3'},0,-8.6)];",
  hss: "M.parts=[newPart('shape',{fam:'HSSR',name:'HSS10X6X1/2'},0,0),newPart('plate',{b:12,t:0.5},0,5.25)];",
  angle: "M.parts=[newPart('shape',{fam:'L',name:'L6X4X1/2'},0,0)];",
  dblL: `M.parts=SPC.TEMPLATES.dblL.f({shape:'L4X4X1/2',gap:0.375,orient:'LLV'}).map(${T});`,
  star: `M.parts=SPC.TEMPLATES.star.f({shape:'L4X4X1/2',gap:0.375}).map(${T});`,
  many: "M.parts=[];for(let i=0;i<14;i++)M.parts.push(newPart('plate',{b:2,t:0.5},(i%2)*2.5,i*0.6));",
  row: "M.parts=[];for(let i=0;i<12;i++)M.parts.push(newPart('plate',{b:1,t:0.5},i*1.1,0));",
};
for (const [name, js] of Object.entries(LAYOUTS)) {
  const r = await p.evaluate(js => {
    const keep = JSON.stringify(M.parts); try { eval(js); fullRebuild();
      if (!R || !R.ok) return { err: 'no results' };
      const B = spdwBuild(), s0 = B.S[0], E = B.D.E.slice(s0.i0, s0.i1);
      /* text boxes (0.9 h per character, as SharedDxf bbox), dimension texts from SharedDxf.dimGeo; shrunk 5 % so a leader that only touches
         a box corner is not counted */
      const texts = E.filter(e => e.t === 'TEXT').concat(...E.filter(e => e.t === 'DIM').map(e => SharedDxf.dimGeo(e).g.filter(g => g.t === 'TEXT')));
      const boxes = texts.map(e => { const w = e.s.length * e.hh * 0.9, rr = (e.rot || 0) * Math.PI / 180, sh = e.j === 2 ? -w : e.j === 1 ? -w / 2 : 0,
        c = Math.cos(rr), s = Math.sin(rr), x0 = e.pts[0][0] + sh * c, y0 = e.pts[0][1] + sh * s, P = [[x0, y0], [x0 + w * c, y0 + w * s], [x0 + w * c - e.hh * s, y0 + w * s + e.hh * c], [x0 - e.hh * s, y0 + e.hh * c]];
        const cx = P.reduce((a, q) => a + q[0], 0) / 4, cy = P.reduce((a, q) => a + q[1], 0) / 4; return { s: e.s, P: P.map(q => [cx + (q[0] - cx) * 0.95, cy + (q[1] - cy) * 0.95]) }; });
      const inP = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], q = P[j]; if ((a[1] > y) !== (q[1] > y) && x < (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
      const X = (p1, p2, p3, p4) => { const d = (a, q, r) => (q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0]); return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0; };
      const lead = E.filter(e => e.t === 'LINE' && /TEXT$/.test(e.l)), bad = [];
      lead.forEach(e => { const [a, q] = e.pts; boxes.forEach(bx => { if (inP(a[0], a[1], bx.P) || [0, 1, 2, 3].some(i => X(a, q, bx.P[i], bx.P[(i + 1) % 4]))) bad.push(bx.s); }); });
      const arrows = E.filter(e => e.t === 'SOLID' && e.op && /TEXT$/.test(e.l));
      const tipsOk = lead.every(e => arrows.some(a => Math.hypot(a.pts[0][0] - e.pts[1][0], a.pts[0][1] - e.pts[1][1]) < 1e-9));
      const dims = E.filter(e => e.t === 'DIM'), dimsAr = dims.filter(e => e.ar && /^SDA/.test(e.ds)).length;
      const cen = dims.filter(e => /\((C LEFT|C BOTTOM)\)$/.test(e.s)), ovr = dims.filter(e => !/\(C (LEFT|BOTTOM)\)$/.test(e.s));
      const cenOk = cen.length === 2 && cen.every(e => e.s.split(' ')[0] === fmtLen(e.meas));
      /* fills: bg SOLIDs only on sheet 1; no band centre inside a hole or void */
      const fills = B.D.E.filter(e => e.bg), off = B.S.slice(1).some(s => B.D.E.slice(s.i0, s.i1).some(e => e.bg));
      const voids = []; R.parts.forEach(q => q.G.prims.forEach(pr => { if (pr.s < 0) voids.push(pr); }));
      const inVoid = (x, y) => voids.some(pr => pr.k === 'circ' ? Math.hypot(x - pr.c[0], y - pr.c[1]) < pr.r - 1e-6 : inP(x, y, pr.pts));
      const fillInVoid = fills.filter(e => { const cx = e.pts.reduce((a, q) => a + q[0], 0) / e.pts.length, cy = e.pts.reduce((a, q) => a + q[1], 0) / e.pts.length; return inVoid(cx, cy); }).length;
      const layers = [...new Set(fills.map(e => e.l))].sort();
      return { bad, leaders: lead.length, arrows: arrows.length, tipsOk, dims: dims.length, dimsAr, ovr: ovr.map(e => e.s), cen: cen.map(e => e.s), cenOk, fills: fills.length, off, fillInVoid, voids: voids.length, layers, nParts: R.parts.length };
    } finally { M.parts = JSON.parse(keep); fullRebuild(); }
    function fmtLen(v) { return nf(v, 'L') + '"'; }
  }, js);
  if (r.err) { ok(false, name + ': ' + r.err); continue; }
  ok(r.bad.length === 0, `${name}: no leader starts in or crosses a text (${r.leaders} leaders)${r.bad.length ? ': ' + r.bad.join(' | ') : ''}`);
  ok(r.leaders === r.nParts && r.arrows === r.leaders && r.tipsOk, `${name}: one arrowhead at the tip of each part leader (${r.arrows} of ${r.leaders})`);
  ok(r.dims === 4 && r.dimsAr === r.dims, `${name}: every dimension with arrowheads (${r.dimsAr} of ${r.dims})`);
  ok(r.ovr.length === 2 && r.ovr.every(s => /^\d+( \d+\/\d+)?"$|^\d+\/\d+"$/.test(s)), `${name}: overall dimensions to 1/16 in: ${r.ovr.join(', ')}`);
  ok(r.cenOk, `${name}: centroid dimensions keep the tool's decimals: ${r.cen.join(', ')}`);
  ok(r.fills > 0 && !r.off && r.fillInVoid === 0 && r.layers.every(l => /^SPC-PARTS(-N)?-FILL$/.test(l)), `${name}: fills on sheet 1 only (${r.fills} SOLIDs on ${r.layers.join(', ')}), none in the ${r.voids} hole(s) / void(s)`);
}

/* mm: the dimensions as the tool shows lengths (no inch fraction) */
const mm = await p.evaluate(() => { const keep = M.settings.units; M.settings.units = 'mm'; fullRebuild(); try { const B = spdwBuild(); return B.D.E.filter(e => e.t === 'DIM').map(e => e.s); } finally { M.settings.units = keep; fullRebuild(); } });
ok(mm.length === 4 && mm.every(s => / mm/.test(s) && !/"/.test(s)), 'mm: dimensions in mm: ' + mm.join(', '));

/* 3. fills off */
const fl = await p.evaluate(() => {
  const B1 = spdwBuild(); localStorage.setItem('spc_dwgFill_v1', 'off'); const B0 = spdwBuild(); localStorage.removeItem('spc_dwgFill_v1');
  const strip = B => JSON.stringify(B.D.E.filter(e => !e.bg).map(e => [e.t, e.l, e.s || '', (e.pts || []).map(q => q.map(v => +v.toFixed(6)))]));
  return { on: B1.D.E.filter(e => e.bg).length, off: B0.D.E.filter(e => e.bg).length, same: strip(B1) === strip(B0) };
});
ok(fl.on > 0 && fl.off === 0, `fills off: no bg entity (on: ${fl.on})`);
ok(fl.same, 'fills off = fills on minus the fill SOLIDs');

/* 4. selection (default project: 2 sheets) */
await p.click('#tab_dwg'); await p.waitForSelector('#spdwPrintSel');
const n = await p.evaluate(() => SPDW.B.S.length);
const full0 = await p.evaluate(() => SPDW.B.D.toDXF({ ltscale: 1, insunits: 1 }));
ok(await p.$eval('#spdwPrintSel', e => e.disabled), 'Print selected disabled with nothing ticked');
const id2 = await p.evaluate(() => SPDW.B.S[1].id), t2 = await p.evaluate(() => SPDW.B.S[1].title);
await p.check(`input[data-spsel="${id2}"]`);
ok((await p.textContent('#spdwPrintSel')).includes('(1)'), 'Print selected (1)');
const printed = await p.evaluate(() => { let got = null; const keep = SharedDxf.printSheets; SharedDxf.printSheets = items => { got = items.map(i => i.title); }; document.querySelector('#spdwPrintSel').click(); SharedDxf.printSheets = keep; return got; });
ok(JSON.stringify(printed) === JSON.stringify([t2]), 'printed exactly the ticked sheet: ' + JSON.stringify(printed));
const sub = await p.evaluate(n => { let got = null; const keep = SharedDxf.download; SharedDxf.download = (t, nm) => { got = { t, nm }; }; document.querySelector('#spdwDxfSel').click(); SharedDxf.download = keep;
  return { nm: got && got.nm, ok: got && SharedDxf.validate(got.t).ok, two: got && new RegExp('\\n2 OF ' + n + '\\r?\\n').test(got.t), one: got && new RegExp('\\n1 OF ' + n + '\\r?\\n').test(got.t), sec: got && got.t.includes('SECTION PROPERTIES (ABOUT THE CENTROID)') }; }, n);
ok(sub.ok && sub.two && !sub.one && !sub.sec && /_sheets_2\.dxf$/.test(sub.nm), 'DXF of selected: valid, sheet 2 only (' + sub.nm + ')');
await p.evaluate(() => renderTab()); await p.waitForSelector('#spdwPrintSel');
ok((await p.textContent('#spdwPrintSel')).includes('(1)') && await p.isChecked(`input[data-spsel="${id2}"]`), 'selection kept across a redraw');
await p.fill('#spdwRng', '1-2, 9'); await p.click('#spdwRngGo');
ok((await p.textContent('#spdwPrintSel')).includes('(2)') && /no sheet 9/.test(await p.textContent('#spdwRngMsg')), 'range 1-2, 9: 2 ticked, "no sheet 9"');
await p.click('#spdwSelNone');
ok((await p.textContent('#spdwPrintSel')).includes('(0)'), 'None: 0 ticked');
const full1 = await p.evaluate(() => SPDW.B.D.toDXF({ ltscale: 1, insunits: 1 }));
ok(full0 === full1, 'full-set DXF unchanged by the selection');
await p.selectOption('#spdwFill', 'off'); await p.waitForSelector('#spdwPrintSel');
const offK = await p.evaluate(() => ({ k: localStorage.getItem('spc_dwgFill_v1'), bg: SPDW.B.D.E.filter(e => e.bg).length }));
await p.selectOption('#spdwFill', 'color'); await p.waitForSelector('#spdwPrintSel');
const onK = await p.evaluate(() => ({ k: localStorage.getItem('spc_dwgFill_v1'), bg: SPDW.B.D.E.filter(e => e.bg).length }));
ok(offK.k === 'off' && offK.bg === 0 && onK.k === null && onK.bg > 0, 'Section fills select: Off writes spc_dwgFill_v1 = off and redraws without fills; Colour removes the key');
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
