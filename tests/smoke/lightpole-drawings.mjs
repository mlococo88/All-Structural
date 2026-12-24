#!/usr/bin/env node
// Light Pole and Sign Post, Drawings tab (LPDW2, 2026-12-08; display and export only, nothing here checks a computed result):
//   1. every dimension carries the filled arrowheads (LDRA: DIM entities flagged ar, style SDA<k>) and its text is the measured value in
//      feet-inches to 1/16 in (DIM16: SharedDxf.fmtFtIn16); every callout leader (a LINE on S-TEXT) ends in an opaque SOLID arrowhead;
//   2. no callout leader starts in or crosses a text (LDRO), in five layouts (pole; pole with a projection; monopost and two-post sign,
//      IBC; monopost sign, LRFDLTS); no vertical dimension line of an elevation runs inside a shaft (the two-post embedment dimension);
//   3. section fills (SFIL): 'color' (default) puts bg SOLIDs on S-CONC-FILL of the elevation(s) and the shaft section only; 'off'
//      (key lpp_dwgFill_v1) none, and then the sheets equal the colour sheets minus those SOLIDs;
//   4. sheet selection (SBSEL): tick sheets 1 and 3 -> "Print selected (2)" prints exactly those two pages; the DXF of selected holds only
//      their entities (valid DXF); the selection survives a redraw; range, None; the full-set DXF is the same text before and after;
//   5. no console errors.
//   node tests/smoke/lightpole-drawings.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { openPage, REPO } from '../lib.mjs';

const LP = path.join(REPO, 'Light Pole and Sign Post.html');
const X = (() => { const c = { console }; c.window = c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(REPO, 'shared/dxf.js'), 'utf8'), c); return c.SharedDxf; })();
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

const CASES = {
  pole: {},
  poleProj: { inputs: { shaftProj: '2' } },
  ibc1: { top: { appMode: 'sign', signPosts: 1 } },
  ibc2: { inputs: { signB: '16', signS: '5' }, top: { appMode: 'sign', signPosts: 2 } },
  lts1: { inputs: { bromsSoil: 'cohesive', bromsC: '1.2' }, top: { codeMode: 'lts', appMode: 'sign', signPosts: 1 } },
};
const o = await openPage(LP, { vw: 1280, vh: 900 });
try {
  await o.p.waitForFunction(() => typeof window.applyState === 'function' && typeof LPP_SUMCTX !== 'undefined' && LPP_SUMCTX, null, { timeout: 30000 });
  for (const [name, mut] of Object.entries(CASES)) {
    await o.p.evaluate(m => { const st = JSON.parse(JSON.stringify(DEFAULT_STATE)); Object.assign(st.inputs, m.inputs || {}); Object.assign(st, m.top || {}); applyState(st); }, mut);
    await o.p.waitForTimeout(500);
    const r = await o.p.evaluate(() => {
      const cx = appMode === 'sign' ? lpsvData() : null; if (cx && cx.error) return { err: cx.error };
      const B = lpdBuild(cx), E = B.D.E;
      const boxes = E.filter(e => e.t === 'TEXT').map(e => { const w = e.s.length * e.hh * 0.9, rr = (e.rot || 0) * Math.PI / 180, sh = e.j === 2 ? -w : e.j === 1 ? -w / 2 : 0,
        c = Math.cos(rr), s = Math.sin(rr), x0 = e.pts[0][0] + sh * c, y0 = e.pts[0][1] + sh * s, P = [[x0, y0], [x0 + w * c, y0 + w * s], [x0 + w * c - e.hh * s, y0 + w * s + e.hh * c], [x0 - e.hh * s, y0 + e.hh * c]];
        const qx = P.reduce((a, q) => a + q[0], 0) / 4, qy = P.reduce((a, q) => a + q[1], 0) / 4; return { s: e.s, P: P.map(q => [qx + (q[0] - qx) * 0.95, qy + (q[1] - qy) * 0.95]) }; });
      const inP = (x, y, P) => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const a = P[i], q = P[j]; if ((a[1] > y) !== (q[1] > y) && x < (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
      const Xs = (p1, p2, p3, p4) => { const d = (a, q, rr) => (q[0] - a[0]) * (rr[1] - a[1]) - (q[1] - a[1]) * (rr[0] - a[0]); return d(p1, p2, p3) * d(p1, p2, p4) < 0 && d(p3, p4, p1) * d(p3, p4, p2) < 0; };
      const ldr = E.filter(e => e.t === 'LINE' && e.l === 'S-TEXT'), bad = [];
      ldr.forEach(e => { const [a, q] = e.pts; boxes.forEach(bx => { if (inP(a[0], a[1], bx.P) || inP(q[0], q[1], bx.P) || [0, 1, 2, 3].some(i => Xs(a, q, bx.P[i], bx.P[(i + 1) % 4]))) bad.push(bx.s); }); });
      const sol = E.filter(e => e.t === 'SOLID' && e.op && e.l === 'S-TEXT');
      const tipped = ldr.filter(e => sol.some(s => e.pts.some(p => Math.hypot(p[0] - s.pts[0][0], p[1] - s.pts[0][1]) < 1e-6))).length;
      const dims = E.filter(e => e.t === 'DIM').map(e => ({ s: e.s, meas: e.meas, ar: !!e.ar && /^SDA/.test(e.ds) }));
      const fills = B.S.filter(s => E.slice(s.i0, s.i1).some(e => e.bg)).map(s => s.id);
      /* LDRO: no dimension line of the elevations runs inside a shaft (the second post's embedment dimension was drawn over the first shaft) */
      const inShaft = [];
      B.S.filter(s => s.id === 'elev' || s.id === 'side').forEach(s => { const Es = E.slice(s.i0, s.i1);
        const R = Es.filter(e => e.l === 'S-CONC' && e.t === 'PL' && e.pts.length === 4 && !e.bg).map(e => { const xs = e.pts.map(q => q[0]), ys = e.pts.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
        Es.filter(e => e.t === 'DIM' && e.ang === 90).forEach(e => { const x = e.pts[2][0], y = (e.pts[2][1] + e.pts[3][1]) / 2; if (R.some(r => x > r[0] + 1e-6 && x < r[2] - 1e-6 && y > r[1] && y < r[3])) inShaft.push(s.id + ': ' + e.s); }); });
      return { bad, ldr: ldr.length, tipped, dims, fills, inShaft, ids: B.S.map(s => s.id), dxf: SharedDxf.validate(B.D.toDXF({ ltscale: 1 })).ok };
    });
    if (r.err) { ok(false, `${name}: no drawings: ${r.err}`); continue; }
    ok(r.dxf, `${name}: DXF valid (${r.ids.join(', ')})`);
    ok(r.bad.length === 0, `${name}: no leader starts in or crosses a text (${r.ldr} leader lines)${r.bad.length ? ': ' + r.bad.join(' | ') : ''}`);
    ok(r.tipped === r.ldr, `${name}: every leader ends in an arrowhead (${r.tipped} of ${r.ldr})`);
    ok(r.dims.length > 0 && r.dims.every(d => d.ar), `${name}: every dimension with arrowheads (${r.dims.filter(d => d.ar).length} of ${r.dims.length})`);
    const wrong = r.dims.filter(d => !d.s.includes(X.str(X.fmtFtIn16(d.meas))) && /\d/.test(d.s));
    ok(wrong.length === 0, `${name}: dimension texts in feet-inches to 1/16 in${wrong.length ? ': ' + wrong.map(d => d.s + ' (' + d.meas + ')').join(', ') : ''}`);
    ok(r.inShaft.length === 0, `${name}: no vertical dimension line runs inside a shaft${r.inShaft.length ? ': ' + r.inShaft.join(', ') : ''}`);
    const want = r.ids.filter(id => id === 'elev' || id === 'side' || /^sec/.test(id));
    ok(JSON.stringify(r.fills) === JSON.stringify(want), `${name}: fills on the elevation(s) and shaft section(s) only: ${r.fills.join(', ')}`);
  }

  /* 3. fills off */
  await o.p.evaluate(() => { applyState(JSON.parse(JSON.stringify(DEFAULT_STATE))); });
  await o.p.waitForTimeout(400);
  const fl = await o.p.evaluate(() => {
    const cnt = B => { const c = {}; B.D.E.forEach(e => { if (e.bg) c[e.l] = (c[e.l] || 0) + 1; }); return c; };
    localStorage.removeItem('lpp_dwgFill_v1'); const B1 = lpdBuild(null);
    localStorage.setItem('lpp_dwgFill_v1', 'off'); const B0 = lpdBuild(null); localStorage.removeItem('lpp_dwgFill_v1');
    const strip = B => JSON.stringify(B.D.E.filter(e => !e.bg).map(e => [e.t, e.l, e.s || '', e.pts.map(q => q.map(v => +v.toFixed(6)))]));
    return { on: cnt(B1), off: cnt(B0), same: strip(B1) === strip(B0) };
  });
  const ks = await o.p.evaluate(() => lpdBuild(null).S.find(s => s.id === 'elev').k);
  ok(ks === 96, `the default pole elevation, with its schedule, stays at 1/8" = 1'-0" (1:${ks})`);   // LP8
  ok(fl.on['S-CONC-FILL'] >= 2 && Object.keys(fl.on).length === 1, 'fills on by default: ' + JSON.stringify(fl.on));
  ok(Object.keys(fl.off).length === 0, 'fills off: no bg entity');
  ok(fl.same, 'fills off = fills on minus the fill SOLIDs');

  /* 4. selection */
  await o.p.evaluate(() => switchTab('drawings')); await o.p.click('#lpdMoreSel > summary');   // LP8: the selection is in a collapsed section
  await o.p.waitForSelector('#lpdPrintSel');
  const full0 = await o.p.evaluate(() => LPDW.B.D.toDXF({ ltscale: 1 }));
  ok(await o.p.$eval('#lpdPrintSel', e => e.disabled), 'Print selected disabled with nothing ticked');
  const ids = await o.p.evaluate(() => LPDW.B.S.map(s => s.id + '|' + s.title));
  const [id1, t1] = ids[0].split('|'), [id3, t3] = ids[2].split('|'), t2 = ids[1].split('|')[1], N = ids.length;
  await o.p.check(`input[data-lpsel="${id1}"]`); await o.p.check(`input[data-lpsel="${id3}"]`);
  ok((await o.p.textContent('#lpdPrintSel')).includes('(2)'), 'Print selected (2)');
  const printed = await o.p.evaluate(() => { let got = null; const keep = SharedDxf.printSheets; SharedDxf.printSheets = items => { got = items.map(i => i.title); }; document.querySelector('#lpdPrintSel').click(); SharedDxf.printSheets = keep; return got; });
  ok(JSON.stringify(printed) === JSON.stringify([t1, t3]), 'printed exactly the ticked sheets in order: ' + JSON.stringify(printed));
  const sub = await o.p.evaluate(([N, t2]) => { let got = null; const keep = SharedDxf.download; SharedDxf.download = (t, n) => { got = { t, n }; }; document.querySelector('#lpdDxfSel').click(); SharedDxf.download = keep;
    return { n: got && got.n, ok: got && SharedDxf.validate(got.t).ok, one: got && new RegExp('\\n1 OF ' + N + '\\r?\\n').test(got.t), two: got && new RegExp('\\n2 OF ' + N + '\\r?\\n').test(got.t), three: got && new RegExp('\\n3 OF ' + N + '\\r?\\n').test(got.t), len: got && got.t.length }; }, [N, t2]);
  ok(sub.ok && sub.one && sub.three && !sub.two && /_sheets_1_3\.dxf$/.test(sub.n), 'DXF of selected: valid, sheets 1 and 3 only (' + sub.n + ', ' + sub.len + ' chars)');
  await o.p.evaluate(() => lpdRender()); await o.p.waitForSelector('#lpdPrintSel');
  ok((await o.p.textContent('#lpdPrintSel')).includes('(2)') && await o.p.isChecked(`input[data-lpsel="${id3}"]`), 'selection kept across a redraw');
  await o.p.fill('#lpdRng', '2-4'); await o.p.click('#lpdRngGo');
  ok((await o.p.textContent('#lpdPrintSel')).includes('(4)'), 'range 2-4 added: 4 ticked');
  await o.p.click('#lpdSelNone');
  ok((await o.p.textContent('#lpdPrintSel')).includes('(0)'), 'None: 0 ticked');
  const full1 = await o.p.evaluate(() => LPDW.B.D.toDXF({ ltscale: 1 }));
  ok(full0 === full1, 'full-set DXF unchanged by the selection');
  /* the fills select: Off stores the key and redraws without fills; Colour removes it */
  await o.p.selectOption('#lpdFill', 'off'); await o.p.waitForTimeout(200);
  const offS = await o.p.evaluate(() => ({ k: localStorage.getItem('lpp_dwgFill_v1'), bg: LPDW.B.D.E.some(e => e.bg), v: document.querySelector('#lpdFill').value }));
  await o.p.selectOption('#lpdFill', 'color'); await o.p.waitForTimeout(200);
  const onS = await o.p.evaluate(() => ({ k: localStorage.getItem('lpp_dwgFill_v1'), bg: LPDW.B.D.E.some(e => e.bg) }));
  ok(offS.k === 'off' && !offS.bg && offS.v === 'off' && onS.k === null && onS.bg, 'Section fills select: Off stored and drawn without fills; Colour removes the key');
  ok(o.errs.length === 0, 'no console errors' + (o.errs.length ? ': ' + o.errs.join(' | ') : ''));
} finally { await o.b.close(); }
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
