// The Concrete Column app (apps/concrete-column) without a browser: the whole design of engine/run.js and what the screens are fed by.
//   1. hand checks of what the published examples do not cover (ACI slenderness, shear, ties, seismic confinement, combinations; AASHTO shear, crack control);
//   2. a wide range of projects: no NaN, no step shown twice, every check's step on the tab its link opens, every step string valid KaTeX, valid DXF files;
//   3. the ratios move the right way; 4. the saved project; 5. the sizes that pass, checked by a new run; 6. the page's files exist.
// The published examples: concrete-column-published.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const A = '../apps/concrete-column/', W = loadShared('steps.js', 'report.js', 'dxf.js', ...['model', 'loads', 'section', 'slender', 'bend', 'shear', 'detail', 'run', 'size', 'drawings', 'notes'].map(f => A + 'engine/' + f + '.js'), A + 'report/builders.js');
const M = W.CCModel, C = W.CCRun, B = W.CCReport, LD = W.CCLoads, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), J = v => JSON.parse(JSON.stringify(v)), PI = Math.PI;
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));
const line = x => { W.katex = katex; try { return W.SharedSteps.line(x, true); } finally { delete W.katex; } };
const ld = (P, o) => M.loadRow(Object.assign({ name: `P ${P}`, P }, o)), cs = (name, type, P, o) => M.caseRow(Object.assign({ name, type, P }, o));
const AA = P => { M.setCode(P, 'aashto'); P.tie.cover = 2; }, RD = P => { P.sec.shape = 'round'; }, SP = P => { RD(P); P.tie.type = 'spiral'; P.tie.s = 3; }, SW = P => { ['x', 'y'].forEach(a => Object.assign(P.slen[a], { lu: 24, sway: true, kmode: 'psi', pt: 2, sP: 6, sE: 6 })); P.loads[1] = ld(700, { xt: 40, xb: 30, xst: 150, xsb: -160, yst: 20, Vy: 30, Vx: 4 }); };
const BR = [cs('Dead', 'DC', 500, { xt: 90, xb: 60, yt: 20, Vy: 4 }), cs('Overlay', 'DW', 60, { xt: 10, xb: 8 }), cs('Live', 'LL', 260, { xt: 120, xb: 90, yt: 30, Vy: 8 }), cs('Wind, high', 'W3', 10, { xt: 130, xb: -140, Vy: 20, sway: true }), cs('Wind 80', 'W5', 5, { xt: 60, xb: -70, Vy: 9, sway: true }), cs('Wind 70', 'W1', 5, { xt: 50, xb: -60, Vy: 8, sway: true }), cs('Wind on LL', 'WL', 5, { xt: 20, xb: -25, Vy: 3, sway: true }), cs('Heat', 'TU', 0, { xt: 30, xb: -30, Vy: 4, sway: true }), cs('Quake', 'EQ', 40, { xt: 250, xb: -260, yt: 120, yb: -130, Vx: 20, Vy: 40, sway: true }), cs('Truck', 'CT', 0, { xb: 300, Vy: 90 })];
const V = {
  start: () => {}, smf: P => { P.seis.on = true; }, sway: SW, psi: P => { P.slen.x.kmode = P.slen.y.kmode = 'psi'; P.slen.x.lu = P.slen.y.lu = 30; }, none: P => { P.slen.on = false; }, tension: P => { P.loads = [ld(-300, { xt: 100, yt: 20, Vy: 20 }), ld(200, { xt: 50 })]; }, axial: P => { P.loads = [ld(900)]; }, noload: P => { P.loads = [ld(0, { xt: 200 })]; }, over: P => { P.loads[0].P = 5000; }, buckles: P => { P.slen.x.lu = 90; P.loads[0].P = 1500; },
  round: P => { RD(P); }, spiral: SP, spiralsmf: P => { SP(P); P.seis.on = true; P.seis.s = 2; SW(P); }, flat: P => { P.sec.b = 48; P.sec.h = 14; P.bars.nb = 9; P.bars.nh = 2; P.tie.lh = 5; P.tie.lb = 2; }, hard: P => { P.conc.fc = 12; P.bars.fy = 80; P.bars.size = 11; P.seis.on = true; P.seis.s = 3; P.loads[0].P = 2500; }, light: P => { P.conc.wc = 0.11; P.bars.nb = 2; P.bars.nh = 2; P.tie.lh = P.tie.lb = 2; P.bars.size = 11; },
  cases: P => { P.lmode = 'case'; SW(P); P.cases.push(cs('Snow', 'R', 40, { xt: 5 }), cs('Quake', 'E', 30, { xt: 120, xb: -130, Vy: 25, sway: true })); P.cmb.fL = 0.5; }, bridge: AA, zone2: P => { AA(P); P.seis.on = true; P.seis.aashto = 'z2'; }, zone4: P => { AA(P); P.seis.on = true; SW(P); P.loads[2].ls = 'ext'; P.loads.push(ld(200, { name: 'Service I', ls: 'svc', xt: 250, yt: 40 })); }, bent: P => { AA(P); P.lmode = 'case'; P.cases = BR.map(c => M.caseRow(c)); SW(P); P.seis.on = true; },
  pier: P => { AA(P); SP(P); P.sec.D = 48; P.bars.n = 20; P.bars.size = 10; P.lmode = 'case'; P.cases = BR.map(c => M.caseRow(c)); P.seis.on = true; }, pierties: P => { AA(P); RD(P); P.loads.push(ld(150, { name: 'Service I', ls: 'svc', xt: 150 })); P.slen.on = false; P.notes = 'A note'; P.title.name = 'Column A'; }, service: P => { AA(P); P.loads.push(ld(-50, { ls: 'svc', xt: 60 }), ld(900, { ls: 'svc' })); }
};
const make = v => { const P = M.defaults(); V[v](P); return M.normalize(P); }, run1 = f => { const P = M.defaults(); f(P); const r = C.run(M.normalize(P)); assert.deepEqual(J(r.issues), []); return r; }, chk = (r, id) => { const c = r.checks.find(q => q.id === id); assert.ok(c, `no check ${id}`); return c; }, val = r => new Map(C.steps(r).map(s => [s.id, s.value]));

/* 24 x 24, f'c 5, 12 #9. P0 = 0.85 (5)(576 - 12) + 12 (60) = 3117 kip; phi P_n,max = 0.65 (0.80)(3117) = 1620.8. In tension 0.9 (12)(60) = 648.
   Round, 36 in, spiral: Ag 1017.9: P0 = 0.85 (5)(1005.9) + 720 = 4995; 0.75 (0.85)(4995) = 3184 kip */
test('ACI axial strength, by hand', () => {
  const r = run1(() => {}), s = run1(SP); near(r.S.P0, 3117, 0.1, 'P_0'); near(val(r).get('pm.Pr'), 1620.8, 0.1, 'phi P_n,max'); near(chk(r, 'pm.p').ratio, 850 / 1620.84, 1e-4, 'ratio'); near(r.S.ft * r.S.Tn, 648, 1e-6, 'tension'); near(val(s).get('pm.Pr'), 0.75 * 0.85 * (0.85 * 5 * (PI * 324 - 12) + 720), 0.1, 'spiral');
});
/* braced, l_u 24 ft, K 1: Kl/r = 288/7.2 = 40 > 34 - 12 (90/110) = 24.2 (single curvature). Ec = 57 sqrt(5000) = 4030.5; Ig = 27,648; 8 bars at 9.436 in and 4 at 3.145 in:
   Ise = 8 (89.04) + 4 (9.89) = 751.9. EI = [0.2 (4030.5)(27,648) + 29,000 (751.9)]/1.6 = 27.558e6; or 0.4 (4030.5)(27,648)/1.6 = 27.859e6 governs. Pc = pi^2 (27.859e6)/288^2 = 3315 kip.
   Cm = 0.6 + 0.4 (90/110) = 0.927; delta = 0.927/(1 - 850/(0.75 x 3315)) = 1.409; Mc = 155.0 kip-ft. Least M2 = 850 (0.6 + 0.72)/12 = 93.5 */
test('ACI slenderness of a braced column, by hand', () => {
  const r = run1(P => { P.slen.x.lu = 24; P.loads.length = 1; }), x = r.D[0].x; near(x.kl, 40, 1e-9, 'Kl/r'); near(x.lim, 34 - 12 * 90 / 110, 1e-9, 'limit'); const EI = 0.4 * 57 * Math.sqrt(5000) * 27648 / 1.6, Pc = PI * PI * EI / 288 / 288, Cm = 0.6 + 0.4 * 90 / 110, de = Cm / (1 - 850 / (0.75 * Pc)); near(val(r).get('sl.x.Pc'), Pc, 2, 'P_c'); near(Pc, 3315, 1.5, 'P_c, the number above'); near(de, 1.409, 0.001, 'delta, the number above'); near(val(r).get('sl.x.Mc'), de * 110, 0.2, 'M_c'); near(val(r).get('sl.x.mn'), 93.5, 0.05, 'least M_2');
  const d = run1(P => { P.slen.x.lu = 24; P.loads = [ld(850, { xt: 110, xb: -90 })]; }).D[0].x; near(d.lim, 40, 1e-9, 'double curvature: 34 + 12 (0.818), at most 40'); assert.equal(d.slender, false);
});
/* sidesway: K 2, l_u 14 ft: 2 (168)/7.2 = 46.7 > 22. beta_ds 0: EI = 0.2 Ec Ig + Es Ise = 22.287e6 + 21.805e6 = 44.09e6, or 0.4 Ec Ig = 44.57e6 governs; Pc = pi^2 (44.57e6)/336^2 = 3897; delta_s = 1/(1 - 700/(0.75 x 3897)) = 1.315; M2 = 50 + 1.315 (200) = 313 */
test('ACI sidesway magnification, by hand', () => {
  const r = run1(P => { P.slen.x.sway = true; P.loads = [ld(700, { xt: 50, xb: 40, xst: 200, xsb: -180, bd: 0.5 })]; }), v = val(r), Pc = PI * PI * 0.4 * 57 * Math.sqrt(5000) * 27648 / 336 / 336, ds = 1 / (1 - 700 / (0.75 * Pc)); near(v.get('sl.x.Ps'), Pc, 2, 'P_c'); near(v.get('sl.x.ds'), ds, 0.001, 'delta_s'); near(ds, 1.315, 0.001, 'the number above'); near(v.get('sl.x.M2'), 50 + ds * 200, 0.2, 'M_2');
});
/* shear along h: d = 12 + (4 x 9.436 + 2 x 3.145)/6 = 19.34 in. Nu/6Ag = 380,000/3456 = 110 psi. Vc = [2 (70.71) + 110](24)(19.34)/1000 = 116.7 kip; Vs = 4 (0.20)(60)(19.34)/10 = 92.8; 0.75 (209.5) = 157.1. s at most d/2 = 9.67 in where Vu > 0.5 phi Vc */
test('ACI shear, by hand', () => {
  const r = run1(P => { P.loads = [ld(380, { xt: 190, xb: -215, Vy: 29 })]; }); near(chk(r, 'v.v').ratio, 29 / 157.1, 3e-4, 'ratio'); const q = run1(P => { P.loads = [ld(380, { xt: 190, xb: -215, Vy: 60 })]; }); near(chk(q, 'v.sm').ratio, 10 / 9.67, 2e-3, 'spacing'); near(chk(q, 'v.am').ratio, 53.03 * 24 * 10 / 60000 / 0.8, 1e-3, 'least shear steel');
});
/* ties: 16 db = 18.05 in governs over 48 dt = 24 and 24. Special moment frame: Ach = 21^2 = 441; 0.3 (576/441 - 1)(5/60) = 0.00765; 0.09 (5/60) = 0.0075; A_sh = 0.00765 (4)(21) = 0.643 in2 of 0.80.
   s at most 6, 6 db = 6.77, 4 + (14 - 6.29)/3 = 6.57 -> 6: 6.0. Pu over 0.3 Ag f'c = 864: 0.2 kf kn Pu/(fyt Ach), kf 1.0, kn 12/10 (every bar held): at 1200 kip 0.2 (1.2)(1200)/(60 x 441) = 0.01088 */
test('ACI ties and seismic confinement, by hand', () => {
  const r = run1(P => { P.seis.on = true; }); near(chk(r, 'rb.s2').ratio, 10 / 18.048, 1e-4, 'spacing of the ties'); near(chk(r, 'sm.pb').ratio, 0.3 * (576 / 441 - 1) * 5 / 60 * 4 * 21 / 0.8, 1e-4, 'A_sh'); near(chk(r, 'sm.s').ratio, 4 / 6, 1e-4, 'spacing in the end regions');
  const h = run1(P => { P.seis.on = true; P.loads = [ld(1200)]; }); near(chk(h, 'sm.pb').ratio, 0.2 * 1.2 * 1200 / (60 * 441) * 4 * 21 / 0.8, 1e-3, 'A_sh, large axial load');
});
/* AASHTO, little axial load: Pu 50, Mu 250 kip-ft, Vu 40 kip, 24 x 24, cover 2, 12 #9: off 3.064; d_e = 12 + (4 x 8.936 + 2 x 2.979)/6 = 18.95; d_v = max(0.9 d_e, 0.72 h) = 17.28; A_s = 6.
   eps = (3000/17.28 - 25 + 40)/(29,000 x 6) = 0.00108; beta = 4.8/(1 + 0.813) = 2.65; theta = 32.8; Vc = 0.0316 (2.65) sqrt(5)(24)(17.28) = 77.6; Vs = 0.8 (60)(17.28)/(10 tan 32.8) = 128.8; Vr = 0.9 (206.4) = 185.7 kip */
test('AASHTO shear by the general procedure, by hand', () => {
  const r = run1(P => { AA(P); P.loads = [ld(50, { xt: 250, Vy: 40 })]; }), dv = Math.max(0.9 * (12 + (4 * 8.936 + 2 * 8.936 / 3) / 6), 17.28), e = (3000 / dv - 25 + 40) / (29000 * 6), be = 4.8 / (1 + 750 * e), th = (29 + 3500 * e) * PI / 180, Vr = 0.9 * (0.0316 * be * Math.sqrt(5) * 24 * dv + 0.8 * 60 * dv / (10 * Math.tan(th))); near(Vr, 185.7, 0.5, 'the number above'); near(chk(r, 'v.v').ratio, 40 / Vr, 1e-3, 'ratio');
});
/* AASHTO crack control: d_c = 3.064, beta_s = 1 + 3.064/(0.7 x 20.936) = 1.209; the spacing 700 (0.75)/(1.209 f_ss) - 2 (3.064). Least steel 0.135 (5)/60 = 0.01125 of 0.0208. Zone 4: A_sh = 0.12 (4)(20)(5/60) = 0.80, 0.30 (4)(20)(5/60)(576/400 - 1) = 0.88 governs, of 0.80 */
test('AASHTO crack control, least steel and confinement, by hand', () => {
  const r = run1(P => { AA(P); P.seis.on = true; P.loads.push(ld(100, { ls: 'svc', xt: 200 })); }), v = val(r), fs = v.get('ck.fs'); assert.ok(fs > 10 && fs < 36); near(v.get('ck.sm'), 525 / (1.20907 * fs) - 6.128, 0.02, 's_max'); near(chk(r, 'rb.min').ratio, 0.01125 / (12 / 576), 1e-6, 'least steel'); near(chk(r, 'sm.pb').ratio, 0.88 / 0.8, 1e-3, 'A_sh');
});
/* D 420, L 215, W +-25: 1.4 (420) = 588; 1.2 (420) + 1.6 (215) = 848; 1.2 (420) +- 25 + 215 = 744, 694; 0.9 (420) +- 25 = 403, 353 */
test('the combinations of both codes, by hand', () => {
  const P = M.defaults(); P.lmode = 'case'; const a = Object.fromEntries(LD.rows(P).map(l => [l.name, l])), g = n => { const k = Object.keys(a).filter(q => q.startsWith(n)); assert.ok(k.length, n); return k.map(q => a[q].P); }; assert.equal(Object.keys(a).length, 6); near(g('1.4D')[0], 588, 1e-9, '1.4D'); near(g('1.2D + 1.6L')[0], 848, 1e-9, '1.2D + 1.6L'); assert.deepEqual(g('1.2D + 1.0W').map(x => Math.round(x)).sort(), [694, 744]); assert.deepEqual(g('0.9D').map(x => Math.round(x)).sort(), [353, 403]); near(a['1.2D + 1.6L + 0.5R'].bd, 504 / 848, 1e-9, 'sustained part');
  P.cmb.fL = 0.5; near(LD.rows(P).find(l => /1\.0W/.test(l.name)).P, 504 + 25 + 107.5, 1e-9, '0.5L with wind');
  /* bridge: DC 500, DW 60, LL 260. Strength I 1.25 (500) + 1.5 (60) + 1.75 (260) = 1170; least dead load 0.9 (500) + 0.65 (60) + 455 = 944; Strength IV 840; Extreme I 560 + 0.5 (260) + 40 = 730; Service I 820 + 5 + 5 */
  const Q = M.defaults(); AA(Q); Q.lmode = 'case'; Q.cases = BR.map(c => M.caseRow(c)); const R = LD.rows(Q), mx = re => Math.max(...R.filter(l => re.test(l.name)).map(l => l.P)); near(mx(/^Strength I( |\(|$)/), 1170, 1e-9, 'Strength I'); near(mx(/^Strength I, least/), 944, 1e-9, 'Strength I, least dead load'); near(mx(/^Strength IV/), 840, 1e-9, 'Strength IV'); near(mx(/^Extreme Event I( |\()/), 730, 1e-9, 'Extreme Event I'); near(mx(/^Service I/), 830, 1e-9, 'Service I'); assert.ok(R.filter(l => /^Extreme/.test(l.name)).every(l => l.ls === 'ext') && R.filter(l => /^Service/.test(l.name)).every(l => l.ls === 'svc'));
});
test('the other code takes the same load cases; one it has no kind for is named', () => {
  const P = M.defaults(); P.lmode = 'case'; P.cases.push(cs('Snow', 'R', 10)); M.setCode(P, 'aashto'); assert.deepEqual(J(P.cases.map(c => c.type)), ['DC', 'LL', 'W3', 'R']); const r = C.run(P); assert.deepEqual(J(r.issues), []); assert.ok(r.remarks.some(t => /Not used.*Snow/.test(t))); M.setCode(P, 'aci'); assert.deepEqual(J(P.cases.map(c => c.type)), ['D', 'L', 'W', 'R']);
});
test('a column free to sway without a sidesway moment is pointed out', () => {
  const t = f => run1(f).remarks.filter(q => /free to sway/.test(q)); assert.equal(t(P => { P.slen.x.sway = true; }).length, 1); assert.match(t(P => { P.slen.x.sway = true; P.slen.y.sway = true; P.loads[0].yst = 10; })[0], /about x, but/); assert.equal(t(P => { P.slen.x.sway = true; P.loads[0].xst = 10; }).length, 0); assert.equal(t(() => {}).length, 0); assert.equal(t(P => { P.slen.x.sway = true; P.lmode = 'case'; }).length, 0); assert.match(t(P => { P.slen.x.sway = true; P.lmode = 'case'; P.cases.forEach(c => { c.sway = false; }); })[0], /Mark the cases/);
});
test('a table of loads from a spreadsheet', () => {
  const q = LD.parse('Load\tP\tMx top\tMx bot\tMy top\tMy bot\tVx\tVy\nA\t1,200\t(50)\t40\t0\t0\t1\t2\t0.4\n\nService I\t900\t10\nbad\tx\ty\t3\t4\t5\n'); assert.equal(q.rows.length, 2); assert.deepEqual([q.rows[0].name, q.rows[0].P, q.rows[0].xt, q.rows[0].xb, q.rows[0].Vy, q.rows[0].bd], ['A', 1200, -50, 40, 2, 0.4]); assert.deepEqual([q.rows[1].ls, q.rows[1].P, q.rows[1].xt, q.rows[1].xb], ['svc', 900, 10, 0]); assert.equal(LD.parse('').rows.length, 0);
});

test('a wide range of projects: values, steps, links, the report, the drawings', () => {
  const bad = [], seen = new Set(), tex = (s, w) => { if (!s || seen.has(s)) return; seen.add(s); try { katex.renderToString(s, { ...W.SharedSteps.katexOpt, throwOnError: true }); } catch (e) { bad.push(`${w}: ${s} (${e.message.slice(0, 80)})`); } };
  Object.keys(V).forEach(at => {
    const P = make(at), r = C.run(P), ids = new Set(); assert.equal(r.issues.length, 0, `${at}: ${r.issues}`); const m = B.model(r); assert.ok(r.checks.length > 8, at); r.checks.forEach(c => { if (Number.isNaN(c.ratio)) bad.push(`${at}: ${c.id} NaN`); if (!B.TABS.some(t => t[0] === c.tab)) bad.push(`${at}: ${c.id} tab ${c.tab}`); if (B.tabOf(c.step) !== c.tab) bad.push(`${at}: ${c.id} links to ${c.tab}, is on ${B.tabOf(c.step)}`); });
    m.sections.forEach(s => s.subs.forEach(u => u.items.forEach(q => { const js = JSON.stringify(q); if (/NaN|undefined|Infinity|\[object/.test(js)) bad.push(`${at}: ${u.id} ${js.match(/.{0,40}(NaN|undefined|Infinity|\[object).{0,20}/)[0]}`); if (q.type === 'figure' && !/^<svg/.test(q.svg)) bad.push(`${at}: ${u.id} has no figure`); if (q.type === 'table') q.rows.forEach(w => { if (w.length !== q.head.length) bad.push(`${at}: ${u.id} row of ${w.length} under ${q.head.length}`); }); if (q.type !== 'steps') return; if (!q.steps.length) bad.push(`${at}: ${u.id} has an empty list of steps`);
      q.steps.forEach(x => { if (ids.has(x.id)) bad.push(`${at}: ${x.id} twice`); ids.add(x.id); if (!Number.isFinite(x.value) && typeof x.value !== 'string') bad.push(`${at}: ${x.id} = ${x.value}`); if (B.tabOf(x.id) !== s.id) bad.push(`${at}: ${x.id} opens ${B.tabOf(x.id)}, is on ${s.id}`); tex(x.sym, x.id); tex(x.eq, x.id); tex(x.sub, x.id); tex(W.SharedSteps.unitTeX(x.unit), `unit of ${x.id}`); if (/katex-error/.test(line(x))) bad.push(`${at}: ${x.id} does not typeset`); }); })));
    C.steps(r).forEach(x => { if (!ids.has(x.id)) bad.push(`${at}: ${x.id} is worked but not shown`); ((x.note || '').match(/Worked: §([\w.]+\w)/g) || []).forEach(t => { if (!C.steps(r).some(q => q.id === t.slice(9))) bad.push(`${at}: ${x.id} refers to ${t}`); }); }); r.checks.forEach(c => { if (!ids.has(c.step)) bad.push(`${at}: ${c.id}: no step ${c.step}`); });
    const t = W.SharedReport.text(W.SharedReport.build(m)), x = /\[\[|NaN|undefined|§\?/.exec(t); if (t.length < 4000 || x) bad.push(`${at}: report text ${x && t.slice(x.index - 60, x.index + 40)}`); W.CCNotes.symbols(P).forEach(q => tex(q[0], 'symbol')); const n = W.CCNotes.of(P); Object.values(n).forEach(L => L.forEach(s => { if (typeof s !== 'string' || /undefined|NaN/.test(s)) bad.push(`${at}: note ${s}`); })); assert.ok(!/pending engineer/i.test(JSON.stringify(n)));
    ['D', 'B'].forEach(paper => { const b = W.CCDraw.build(r, { paper }), v = W.SharedDxf.validate(b.D.toDXF()); assert.ok(v.ok, `${at} ${paper}: ${v.errors.slice(0, 2)}`); assert.equal(b.sheets.length, 2); });
  }); assert.deepEqual(bad.slice(0, 25), []);
});

test('the ratios move the right way', () => {
  const of1 = f => { const P = M.defaults(); f(P); return Object.fromEntries(C.run(M.normalize(P)).checks.map(c => [c.id, c.ratio])); };
  [[() => {}, 'ACI', []], [P => { AA(P); P.seis.on = true; P.loads.push(ld(100, { ls: 'svc', xt: 220 })); }, 'AASHTO', ['ck.s']]].forEach(([z, nm, ck]) => { const a = of1(z), up = (f, ids, m) => { const b = of1(P => { z(P); f(P); }); ids.forEach(i => assert.ok(b[i] > a[i] + 1e-6, `${nm}, ${m}, ${i}: ${a[i]} -> ${b[i]}`)); };
    up(P => { P.sec.b = P.sec.h = 20; }, ['pm.p', 'pm.b', 'v.v'], 'a smaller section'); up(P => { P.conc.fc = 3.5; }, ['pm.p', 'pm.b', 'v.v'], 'weaker concrete'); up(P => { P.bars.size = 6; }, ['pm.p', 'pm.b', 'rb.min'].concat(ck), 'smaller bars'); up(P => { P.loads.forEach(l => { ['xt', 'xb', 'yt', 'yb'].forEach(k => { l[k] *= 1.5; }); }); }, ['pm.b'].concat(ck), 'larger moments'); up(P => { P.loads.forEach(l => { l.Vy *= 2; }); }, ['v.v'], 'more shear'); up(P => { P.tie.s = 12; }, ['v.v', 'rb.s2'], 'wider ties'); up(P => { P.slen.x.lu = P.slen.y.lu = 40; }, ['pm.b'], 'a longer column'); up(P => { P.tie.cover = 3; }, ['pm.b'].concat(ck), 'more cover'); up(P => { P.loads[0].P = 1300; }, ['pm.p'], 'more axial load'); });
  const s = f => of1(P => { P.seis.on = true; f(P); }); assert.ok(s(P => { P.seis.s = 6; })['sm.pb'] > s(() => {})['sm.pb']); assert.ok(s(P => { P.tie.lh = 3; })['sm.pb'] > s(() => {})['sm.pb']);
});
test('the strength is the same from both sides, and the same for a turned section', () => {
  const S = W.CCSection, P = M.defaults(); P.sec.b = 20; P.sec.h = 30; P.bars.nb = 3; P.bars.nh = 5; const Q = J(P); Q.sec.b = 30; Q.sec.h = 20; Q.bars.nb = 5; Q.bars.nh = 3; const a = S.of(M.normalize(P)), b = S.of(M.normalize(Q)); [[300, 200, 90], [900, 60, 300], [-100, 100, 20], [0, 300, 0]].forEach(([p, x, y]) => near(S.capacity(a, p, x * 12, y * 12).ratio, S.capacity(b, p, y * 12, x * 12).ratio, 2e-3, `P ${p}`)); near(S.capacity(a, 500, 1200, 600).ratio, S.capacity(a, 500, -1200, 600).ratio, 1e-9, 'sign of the moment');
});

test('the inputs that do not agree are named, and nothing is worked', () => {
  const bad = f => { const P = M.defaults(); f(P); const r = C.run(P); assert.ok(r.issues.length, String(f)); assert.equal(r.checks.length, 0); assert.equal(C.verdict(r).c, 'open'); assert.ok(W.SharedReport.text(W.SharedReport.build(B.model(r))).includes(r.issues[0].slice(0, 20))); };
  bad(P => { P.sec.b = 0; }); bad(P => { P.loads = []; }); bad(P => { P.bars.nb = 1; }); bad(P => { P.tie.cover = 12; }); bad(P => { P.conc.fc = 0; }); bad(P => { P.tie.s = 0; }); bad(P => { P.slen.x.lu = 0; }); bad(P => { P.lmode = 'case'; P.cases = []; }); bad(P => { RD(P); P.bars.n = 2; }); bad(P => { AA(P); P.loads.forEach(l => { l.ls = 'svc'; }); });
});

test('the saved project: a round trip, an old or damaged one, its own keys', () => {
  const P = make('bent'), st = new Map(), LS = { getItem: q => (st.has(q) ? st.get(q) : null), setItem: (q, v) => st.set(q, String(v)), removeItem: q => st.delete(q) }; P.title.name = 'A'; assert.deepEqual(J(M.normalize(J(P))), J(P)); assert.deepEqual(J(M.fromFile(J(M.toFile(P))).project), J(P)); assert.throws(() => M.fromFile({ format: 'other' })); assert.ok(M.save(LS, P)); assert.deepEqual(J(M.load(LS).project), J(P));
  Object.values(M.KEYS).forEach(q => assert.ok(q.startsWith('concretecolumn.'), q)); assert.equal(M.KEYS.projects, 'concretecolumn.projects.v1'); LS.setItem(M.KEYS.current, '{bad'); const r = M.load(LS); assert.equal(r.unreadable, true); assert.equal(st.get(M.KEYS.unreadable), '{bad'); assert.deepEqual(J(M.normalize({ sec: { b: 'x' }, loads: 3, conc: null, code: 'zz', tie: { type: 'zz' } })).sec, J(M.defaults()).sec);
  assert.throws(() => M.normalize(Object.assign(M.defaults(), { v: 2 })), /newer/); const Q = M.defaults(); Q.extra = { a: 1 }; assert.deepEqual(J(M.normalize(Q)).extra, { a: 1 }, 'unknown fields are kept');
});

test('sizes that pass: the new project is run again and meets every check', () => {
  const S = { heavy: P => { P.loads.forEach(l => { l.P *= 3; l.xt *= 3; l.xb *= 3; }); }, small: P => { P.sec.b = P.sec.h = 14; }, zone4: V.zone4, pier: P => { V.pier(P); P.sec.D = 30; }, smf: V.smf, slender: P => { SW(P); P.slen.x.lu = 30; } };
  Object.keys(S).forEach(v => { const P = M.defaults(); S[v](P); const P1 = M.normalize(P), b = JSON.stringify(P1); assert.equal(C.run(P1).status, 'fail', v); const z = W.CCSize.size(P1); assert.equal(JSON.stringify(P1), b, 'the project is not changed'); const Q = J(P1); z.changes.forEach(c => M.set(Q, c.path, c.to)); const no = C.run(M.normalize(Q)).checks.filter(c => c.st === 'fail').map(c => c.id); assert.deepEqual(J(no), [], v); assert.ok(z.found, v); assert.equal(z.left.length, 0, v); });
});

test('the page loads files that exist, and every file of the app', () => {
  const d = path.join(ROOT, 'apps/concrete-column'), h = fs.readFileSync(path.join(d, 'index.html'), 'utf8'), f = [...h.matchAll(/'((?:\.\.\/\.\.\/shared|engine|ui|report)\/[\w-]+\.(?:js|css))'/g)].map(m => m[1]); f.forEach(q => assert.ok(fs.existsSync(path.join(d, q)), q)); ['engine', 'ui', 'report'].forEach(k => fs.readdirSync(path.join(d, k)).forEach(q => assert.ok(f.includes(`${k}/${q}`), `${k}/${q} is not loaded`))); assert.ok(!/type="module"/.test(h));
});
