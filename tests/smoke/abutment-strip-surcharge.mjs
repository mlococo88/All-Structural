#!/usr/bin/env node
// Abutment calculator: strip, line and point surcharges behind the wall as ES (ABSTS, 2026-12-22) [AASHTO LRFD 10th Ed. 3.11.6.2, Eqs. -1, -2, -3].
//   node tests/smoke/abutment-strip-surcharge.mjs [file]
// The pressures are integrated here by the midpoint rule from the equations typed again in this file; the tool uses closed forms (strip, line) and
// Simpson's rule (point). Default project: H_s = 19 ft above the footing, t_f = 3 ft, L_heel = 5 ft, backwall 5 ft, L_ab = 44 ft.
// By hand, line Q = 3 kip/ft at X = 10 ft on the stem (H_s = 19 ft): V = (2Q/π)·H²/(X² + H²) = 1.90986·361/461 = 1.4956 kip/ft,
//   M = (2Q/π)[H − X·atan(H/X)] = 1.90986[19 − 10(1.08630)] = 15.540 kip-ft/ft.
// Strip p = 1.5 ksf, 3 to 7 ft: V = (2p/π)·19·[atan(7/19) − atan(3/19)] = 0.95493·19·(0.35299 − 0.15660) = 3.563 kip/ft.
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.resolve(REPO, process.argv.slice(2).find(a => !a.startsWith('--')) || 'abutment_calculator.html');
let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const near = (a, b, tol) => isFinite(a) && Math.abs(a - b) <= tol, rel = (a, b, t) => near(a, b, t * Math.max(1e-9, Math.abs(b)));

const o = await openPage(FILE, { vw: 1400, vh: 1000 });
await o.p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
const r = await o.p.evaluate(() => {
  const snap = () => JSON.stringify(window.LAST_R, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v), out = {}, dc = id => (LAST_R.dash.find(x => x.id === id) || {}).dc;
  recalcAll(); const st0 = JSON.stringify(S); out.base = snap(); out.fp0 = LAST_R.fingerprint;
  { const sv = JSON.parse(st0); delete sv.surch; S = abutMergeState(sv); migrate(); recalcAll(); out.old = snap(); }
  const R0 = LAST_R; out.b = { Mu: R0.stemDem.Mu, Vu: R0.stemDem.Vu, bw: R0.bwDem.MuBW, bwV: R0.bwDem.VuBW, Ms: R0.stemDem.MsStem, sl: dc('sliding'), ecc: dc('ecc'), brg: dc('bearing') };
  S.surch.on = 1; recalcAll(); out.none = { w: WARNINGS.some(w => /on with no load entered/.test(w.msg)), Mu: LAST_R.stemDem.Mu, g: !!LAST_R.groups.ESph };
  const set = L => { S.surch.on = 1; S.surch.n = L.length; S.surch.list = L.map(q => Object.assign({ type: 'strip', x: 0, b: 0, q: 0, y: 0 }, q)); recalcAll(); };
  const get = () => { const R = LAST_R; return { g: { Hs: S.geom.soilH, tf: S.geom.tf, Lh: S.geom.Lheel, Lab: S.geom.Lab, hb: R.bwDem.hbwRet, xb: R.geo.xStemBack }, tot: R.surch.tot, st: R.surch.at(S.geom.soilH, 0, false), bw: R.surch.at(R.bwDem.hbwRet, 0, true),
    h: { Hx: R.groups.ESph.Hx, Mh: R.groups.ESph.Mh }, v: R.groups.ESpv ? { V: R.groups.ESpv.V, Mv: R.groups.ESpv.Mv, Mt: R.groups.ESpv.Mt } : null, Mu: R.stemDem.Mu, Vu: R.stemDem.Vu, bwM: R.bwDem.MuBW, bwV: R.bwDem.VuBW, Ms: R.stemDem.MsStem,
    sup: R.superChk, sl: dc('sliding'), ecc: dc('ecc'), brg: dc('bearing') }; };
  set([{ type: 'line', x: 10, q: 3 }]); out.line = get(); set([{ type: 'strip', x: 3, b: 4, q: 1.5 }]); out.strip = get(); set([{ type: 'point', x: 4, q: 20, y: 5 }]); out.point = get();
  set([{ type: 'strip', x: 3, b: 4, q: 1.5 }, { type: 'line', x: 10, q: 3 }, { type: 'point', x: 4, q: 20, y: 5 }]); buildInputs(); recalcAll(); out.all = get(); let R = LAST_R; out.fp = R.fingerprint;
  // stability groups: factors 0.75 / 1.50, vertical part out of sliding and eccentricity
  out.gam = [...new Set(R.permTables['Strength I'].map(c => c.gset.ESph))].sort(); out.svc = R.permTables['Service I'][0].gset.ESph; out.excl = R.checks.ecc.c.gset.ESpv; out.brgV = [...R.combosLS('Strength I')].map(c => c.gset.ESpv); out.lbl = /·ES/.test(R.permTables['Strength I'][0].lbl);
  const end = (sel, el, k) => { const a = R.buildVM(sel)[el][k]; return a[a.length - 1]; };
  out.vm = [end('ls:' + R.stemDem.ls, 'stem', 'M'), R.stemDem.Mu, end('ls:Strength I', 'backwall', 'M'), R.bwDem.MuBW, Math.abs(end('ls:' + R.heelDem.ls, 'heel', 'M')), R.heelDem.Mu, stemProfAt(R, 0).Mu]; out.mid = [stemProfAt(R, 7).Mu, figInterp(R.buildVM('ls:' + R.stemDem.ls).stem.pos.map((y, i) => ({ y, p: R.buildVM('ls:' + R.stemDem.ls).stem.M[i] })), 7)];
  const txt = {}; ['tab-loads', 'tab-comb', 'tab-struct', 'tab-vm', 'tab-tables'].forEach(id => { renderTabContent(id); const el = document.getElementById(id); txt[id] = el.textContent; out['kt_' + id] = el.querySelectorAll('.katex-error').length; });
  out.txt = { t1: /Strip, Line and Point Surcharges/.test(txt['tab-loads']) && !!document.querySelector('[data-cid="o-surch"]'), t5: (txt['tab-struct'].match(/§1\.4b/g) || []).length >= 2, inp: document.querySelectorAll('#surchTbl [data-path]').length, nu: !!document.querySelector('[data-path="surch.nu"]'), comp: /Compaction-induced earth pressure:/.test(txt['tab-loads']) };
  try { out.rep = /Strip, Line and Point Surcharges/.test(JSON.stringify(abrModel())); } catch (e) { out.rep = 'throws ' + e.message; }
  // semi-integral: only below the seat; integral: flagged, not used
  S.iab.type = 'semi'; recalcAll(); R = LAST_R; out.semi = { c: R.surch.cF, at: R.surch.at(S.geom.soilH, R.surch.cF, false), vm: [end('ls:' + R.stemDem.ls, 'stem', 'M'), R.stemDem.Mu] };
  S.iab.type = 'integral'; S.fnd.branch = 'pile'; recalcAll(); out.int = !LAST_R.surch && WARNINGS.some(w => /not used by the integral abutment design/.test(w.msg) && /surcharges/.test(w.msg));
  S = JSON.parse(st0); recalcAll(); out.back = snap();
  return out;
});
// the published equations, typed again
const PI = Math.PI, strip = (p, a, b, Z) => { const al = Math.atan(a / Z), de = Math.atan((a + b) / Z) - al; return 2 * p / PI * (de - Math.sin(de) * Math.cos(de + 2 * al)); };
const line = (Q, X, Z) => 4 * Q * X * X * Z / (PI * (X * X + Z * Z) ** 2);
const point = (P, X, Y, Z, nu) => { const R = Math.sqrt(X * X + Y * Y + Z * Z); return Math.max(0, P / (PI * R * R) * (3 * Z * X * X / R ** 3 - R * (1 - 2 * nu) / (R + Z))); };
const mid = (f, a, b, n = 20000) => { const d = (b - a) / n; let V = 0, M = 0; for (let i = 0; i < n; i++) { const Z = a + (i + 0.5) * d, p = f(Z) * d; V += p; M += p * (b - Z); } return { V, M }; };
const G = r.all.g, H = G.Hs + G.tf;
check(r.old === r.base, 'off (default) or a file saved without the input: identical results and Input ID');
check(r.none.w && !r.none.g && r.none.Mu === r.b.Mu, 'on with no load: flagged, nothing applied');
check(near(r.line.st.V, 1.4956, 5e-4) && near(r.line.st.M, 15.540, 5e-3), 'line load, hand values on the stem: 1.4956 kip/ft, 15.540 kip-ft/ft: ' + JSON.stringify([r.line.st.V, r.line.st.M]));
{ const a = mid(Z => line(3, 10, Z), 0, G.Hs), b = mid(Z => line(3, 10, Z), 0, G.hb), t = mid(Z => line(3, 10 - G.Lh, Z), 0, H); check(rel(r.line.st.V, a.V, 1e-6) && rel(r.line.st.M, a.M, 1e-6) && rel(r.line.bw.V, b.V, 1e-6) && rel(r.line.bw.M, b.M, 1e-6) && rel(r.line.h.Hx, t.V * G.Lab, 1e-6) && rel(r.line.h.Mh, t.M * G.Lab, 1e-6), 'line load: stem, backwall and (beyond the heel, x′ = 5 ft) stability equal to the integrated Eq. 3.11.6.2-3'); }
{ const f = Z => strip(1.5, 3, 4, Z), a = mid(f, 0, G.Hs), b = mid(f, 0, G.hb), t = mid(f, 0, H), t2 = mid(Z => strip(1.5, 0, 7 - G.Lh, Z), 0, H); check(near(r.strip.st.V, 3.563, 1e-3) && rel(r.strip.st.V, a.V, 1e-6) && rel(r.strip.st.M, a.M, 1e-6) && rel(r.strip.bw.V, b.V, 1e-6) && rel(r.strip.bw.M, b.M, 1e-6) && t.M > t2.M && rel(r.strip.h.Hx, Math.max(t.V, t2.V) * G.Lab, 1e-6) && rel(r.strip.h.Mh, t.M * G.Lab, 1e-6), 'strip: stem, backwall and stability equal to the integrated Eq. 3.11.6.2-1');
  check(near(r.strip.v.V, 1.5 * 2 * G.Lab, 1e-9) && near(r.strip.v.Mv, 1.5 * 2 * G.Lab * (G.xb + 4), 1e-9), 'strip: vertical part over the heel 1.5 × (5 − 3) × 44 = 132 kip at 4 ft behind the stem'); }
{ const f = Z => point(20, 4, 0, Z, 0.49), a = mid(f, 0, G.Hs), ny = 1100, d = G.Lab / ny, t = mid(Z => { let s = 0; for (let i = 0; i < ny; i++) s += point(20, 4, -G.Lab / 2 + (i + 0.5) * d - 5, Z, 0.49) * d; return s; }, 0, H, 2500);
  check(rel(r.point.st.V, a.V, 2e-4) && rel(r.point.st.M, a.M, 2e-4) && rel(r.point.h.Hx, t.V, 5e-4) && rel(r.point.h.Mh, t.M, 5e-4) && near(r.point.v.V, 20, 1e-9) && near(r.point.v.Mt, 100, 1e-9), 'point: stem at Y = 0 and total over the wall equal to the integrated Eq. 3.11.6.2-2; 20 kip vertical at y = 5 ft');
  let s = 0; for (let i = 0; i < 200000; i++) s += point(1, 4, -400 + (i + 0.5) * 0.004, 6, 0.5) * 0.004; check(rel(s, line(1, 4, 6), 1e-4), 'the point equation at ν = 0.5 summed along the wall gives the line equation (equations typed correctly)'); }
check(rel(r.all.st.M, r.line.st.M + r.strip.st.M + r.point.st.M, 1e-9) && rel(r.all.h.Mh, r.line.h.Mh + r.strip.h.Mh + r.point.h.Mh, 1e-9), 'three loads: the sum of each');
check(near(r.all.Mu, r.b.Mu + 1.5 * r.all.st.M, 1e-9) && near(r.all.Vu, r.b.Vu + 1.5 * r.all.st.V, 1e-9) && near(r.all.bwM, r.b.bw + 1.5 * r.all.bw.M, 1e-9) && near(r.all.bwV, r.b.bwV + 1.5 * r.all.bw.V, 1e-9) && near(r.all.Ms, r.b.Ms + r.all.st.M, 1e-9), `stem M_u ${r.b.Mu.toFixed(2)} -> ${r.all.Mu.toFixed(2)}, backwall ${r.b.bw.toFixed(2)} -> ${r.all.bwM.toFixed(2)} kip-ft/ft: + 1.50·M_ES; Service I + 1.00·M_ES`);
check(JSON.stringify(r.gam) === '[0.75,1.5]' && r.svc === 1 && r.excl === 0 && r.brgV.some(v => v > 0) && r.brgV.some(v => v === 0) && r.lbl, 'γ_ES 0.75 / 1.50 permuted, 1.00 at Service I; the vertical part is out of eccentricity; bearing runs with and without it (ABRW, 2026-12-23)');
check(r.all.sl > r.b.sl && r.all.ecc > r.b.ecc && r.all.brg > r.b.brg, `sliding ${r.b.sl.toFixed(3)} -> ${r.all.sl.toFixed(3)}, eccentricity ${r.b.ecc.toFixed(3)} -> ${r.all.ecc.toFixed(3)}, bearing ${r.b.brg.toFixed(3)} -> ${r.all.brg.toFixed(3)}`);
check(near(r.vm[0], r.vm[1], 1e-6) && near(r.vm[2], r.vm[3], 1e-6) && near(r.vm[4], r.vm[5], 1e-6) && near(r.vm[6], r.vm[1], 1e-6) && near(r.mid[0], r.mid[1], 0.05) && near(r.all.sup.stemSum, r.all.sup.stemSvc, 1e-6), 'diagrams, the M_u(z) profile and the superposition check agree with the design moments');
check(r.txt.t1 && r.txt.t5 && r.txt.inp === 9 + 1 + 1 && r.txt.nu && r.txt.comp, 'inputs, Tab 1 §1.4b, Tab 5 terms, the compaction statement: ' + JSON.stringify(r.txt));
check(['tab-loads', 'tab-comb', 'tab-struct', 'tab-vm', 'tab-tables'].every(k => r['kt_' + k] === 0), 'no equation errors');
check(r.rep === true, 'the Report carries §1.4b: ' + r.rep);
{ const a = mid(Z => strip(1.5, 3, 4, Z) + line(3, 10, Z) + point(20, 4, 0, Z, 0.49), r.semi.c, G.Hs); check(r.semi.c > 0 && rel(r.semi.at.V, a.V, 2e-4) && rel(r.semi.at.M, a.M, 2e-4) && near(r.semi.vm[0], r.semi.vm[1], 1e-6), 'semi-integral: the stem takes the pressure below the seat only'); }
check(r.int, 'integral abutment: flagged, not applied');
check(r.fp !== r.fp0 && r.back === r.base, 'Input ID changes; turned off again: identical to the start');
check(!o.errs.length, 'no page errors ' + JSON.stringify(o.errs));
await o.b.close();
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
