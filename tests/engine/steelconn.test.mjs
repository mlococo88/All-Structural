// Steel Connection Design (apps/steel-connection/engine): against the worked results of the AISC Design Examples V16.0, Vol. 1 (named per test), and hand
// checks. The examples round to three figures and read tables; tolerances are 1.5 % unless noted.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const ENG = ['model', 'groups', 'checks', 'shear', 'column', 'moment', 'hss', 'run', 'notes', 'parts', 'drawings'].map(f => path.join(ROOT, 'apps/steel-connection/engine', f + '.js'));
const W = loadShared('steps.js', 'aisc-w.js', 'aisc-hss.js', 'dxf.js', ...ENG), M = W.SCModel, G = W.SCGroups, R = W.SCRun;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg}: ${a} vs ${b}`);
const d1 = (kind, o, V, N, method, MM) => { const c = M.connection(kind, Object.assign({}, o)); c.loads = [M.load('x', { V, N: N || 0, M: MM || 0 })]; const d = R.design(c, method || 'LRFD'); assert.equal(d.err, ''); return d; };
const st = (d, id) => { for (const k of d.checks) { const s = k.steps.find(x => x.id === id); if (s) return s.value; } throw new Error('no step ' + id); };
/* both methods: [step id, LRFD, ASD, tolerance] */
const both = (name, kind, o, L, A, list) => test(name, () => { const dl = d1(kind, o, L[0], L[1], 'LRFD', L[2]), da = d1(kind, o, A[0], A[1], 'ASD', A[2]); list.forEach(([id, vl, va, tol]) => { near(st(dl, id), vl, tol || 0.015, `${id} LRFD`); if (va != null) near(st(da, id), va, tol || 0.015, `${id} ASD`); }); });

const grid = (r, s, nc = 1, sh = 3) => { const o = []; for (let j = 0; j < nc; j++) for (let i = 0; i < r; i++) o.push([j * sh, i * s]); return o; };
const pull = (deg, e) => { const a = deg * Math.PI / 180; return [Math.sin(a), Math.cos(a), e * Math.cos(a)]; };

test('Steel Connection: bolt groups by the instantaneous center method (Manual Tables 7-6 to 7-8, Examples A-17, A-19, A-24)', () => {
  [[grid(4, 3), 0, 1.5, 3.54], [grid(4, 3, 2), 0, 10.5, 2.33], [grid(5, 3, 2), 30, 11.25, 3.53], [grid(5, 3), 30, 2.5, 4.07], [grid(6, 3, 2, 5.5), 0, 16, 3.55], [grid(6, 3, 2, 5.5), 15, 14, 4.05]].forEach(([p, a, e, C]) => near(G.bolts(p, ...pull(a, e)), C, 0.008, `C at ${a} deg, e ${e}`));
  near(G.boltsMoment(grid(4, 3, 2)), 26.0, 0.003, "C' 4 x 2"); near(G.boltsMoment(grid(5, 3, 2)), 38.7, 0.003, "C' 5 x 2");
  assert.equal(G.bolts(grid(5, 3), 0, 1, 0), 5);
  /* the shares of the bolts are in equilibrium with the load */
  const p = grid(4, 3, 2), F = pull(20, 8), s = G.boltShares(p, ...F), cx = 1.5, cy = 4.5, T = s.f.reduce((a, f, i) => { const X = f.x * f.r, Y = f.y * f.r; return [a[0] + X, a[1] + Y, a[2] + (p[i][0] - cx) * Y - (p[i][1] - cy) * X]; }, [0, 0, 0]);
  near(T[0], s.C * F[0], 1e-4, 'X'); near(T[1], s.C * F[1], 1e-4, 'Y'); near(T[2], s.C * F[2], 1e-4, 'moment');
  assert.ok(Math.abs(G.bolts(p, -F[0], F[1], F[2]) - s.C) < 1e-6, 'a push and a pull give the same C');
  /* Example A-25, elastic method: 0.352 P */
  near(G.elastic(grid(6, 3, 2, 5.5), 0, 1, 16), 0.352, 0.01, 'elastic');
});
test('Steel Connection: weld groups by the instantaneous center method (Manual Tables 8-4 to 8-8, Examples A-2A, A-5, A-26, A-27)', () => {
  const C = [[5, 0, 0, 0], [0, 0, 0, 10], [0, 10, 5, 10]]; near(G.welds(C, 0, 1, 8.75) / 10, 1.88, 0.008, 'C-shaped, 0 deg'); near(G.welds(C, ...pull(75, 8.75)) / 10, 3.45, 0.008, 'C-shaped, 75 deg'); near(2 * G.welds([[0, 0, 0, 23.5]], 0, 1, 4) / 23.5, 3.61, 0.008, 'two lines');
  near(G.welds([[0, 0, 0, 10]], 0, 1, 0), 10 * G.F16, 1e-3, 'along the weld'); near(G.welds([[0, 0, 0, 10]], 1, 0, 0), 15 * G.F16, 1e-3, 'across the weld: 1.5 times');
  const e = G.elasticWeld(C, 0, 1, 8.75); near(e.J, 385, 0.005, 'Ip'); near(e.f, 0.177, 0.01, 'elastic');
});

both('Steel Connection: single plate, conventional (Example A-17A)', 'spl', { sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'W16X50' }, bolts: { n: 4 }, plate: { t: 0.25, lev: 1.25, leh: 1.5, a: 3, w: 3 } }, [49.6], [33],
  [['py.Rc', 86.4, 57.6], ['pr.Rc', 58.5, 39.0], ['pb.Rc', 65.3, 43.6], ['bg.C', 3.54], ['bg.Rc', 58.5, 38.9]]);
both('Steel Connection: single plate with an axial force (Example A-17B)', 'spl', { sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'W18X50', sb: 0.5 }, bolts: { n: 5, d: 0.875, def: false, y1: 3 }, plate: { t: 0.5, lev: 1.25, leh: 2.5, a: 2.25 + 0.25, w: 5 } }, [75, 60], [50, 40],
  [['bg.R', 96.0, 64.0], ['bg.Rc', 98.9, 65.9], ['sw.Rc', 602, 402], ['py.Rc', 218, 145], ['pt.Rc', 327, 217], ['pr.Rc', 139, 92.5], ['pn.Rc', 232, 155], ['pf.Mc', 1180, 784], ['pz.Mc', 840, 560], ['pf.ck', 0.181, 0.182, 0.03], ['pz.ck', 0.500, 0.501, 0.02], ['pb.Rc', 177, 118], ['pa.RcL', 242, 161], ['pa.RcU', 251, 168], ['pi.ck', 0.241, 0.241, 0.03], ['by.Rc', 192, 128], ['bt.Rc', 662, 440], ['bn.Rc', 256, 171]]);
both('Steel Connection: single plate, extended (Example A-19A)', 'spl', { sup: { type: 'cw', shape: 'W14X90' }, beam: { shape: 'W16X36', sb: 7.25 }, bolts: { n: 4, nc: 2 }, plate: { t: 0.5, lev: 1.5, leh: 1.25, a: 9, w: 5 } }, [36], [24],
  [['bg.C', 2.33], ['bg.Rc', 41.7, 27.7], ['tm.Mm', 690], ['tm.tx', 0.575], ['py.Rc', 180, 120], ['pr.Rc', 125, 83.0], ['pb.Rc', 145, 96.5], ['pf.Mr', 324, 216], ['pf.Mc', 810, 539], ['pf.ck', 0.200, 0.201, 0.02], ['pz.Mc', 624, 416]]);
both('Steel Connection: single plate, extended, with an axial force (Example A-19B)', 'spl', { sup: { type: 'cw', shape: 'W14X90' }, beam: { shape: 'W18X60', sb: 7.5 }, bolts: { n: 5, nc: 2, d: 1, def: false }, plate: { t: 0.75, lev: 1.5, leh: 2, a: 9.75, w: 8 } }, [75, 60], [50, 40],
  [['tm.Mm', 1820], ['tm.tx', 0.971], ['pf.Mc', 1900, 1260], ['pf.ck', 0.246, 0.248, 0.02], ['pr.Rc', 199, 133], ['pz.Mc', 1260, 840], ['pz.ck', 0.592, 0.592, 0.02], ['pb.Rc', 237, 158], ['pa.RcL', 369, 246], ['pa.RcU', 407, 271], ['pi.ck', 0.127, 0.127, 0.03], ['bt.Rc', 792, 527], ['sw.Rc', 386, 258], ['sl.Rc', 42.4, 28.3]]);
test('Steel Connection: plate in compression (Example A-19B)', () => { const o = { sup: { type: 'cw', shape: 'W14X90' }, beam: { shape: 'W18X60', sb: 7.5 }, bolts: { n: 5, nc: 2, d: 1, def: false }, plate: { t: 0.75, lev: 1.5, leh: 2, a: 9.75, w: 8 } }; near(st(d1('spl', o, 75, -60), 'pc.Rc'), 410, 0.015, 'LRFD'); near(st(d1('spl', o, 50, -40, 'ASD'), 'pc.Rc'), 272, 0.015, 'ASD'); });

both('Steel Connection: double angle, all bolted (Example A-1A)', 'da', { sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'W36X231' }, bolts: { n: 8 }, ang: { t: 0.3125, lw: 3.5, lo: 5, gw: 2.25, go: 3, lev: 1.25 } }, [226], [151],
  [['py.Rc', 441, 294], ['pr.Rc', 302, 201], ['pb.Rc', 315, 210], ['bg.Rc', 281, 187], ['bs.Rc', 281, 187]]);
both('Steel Connection: double angle with an axial force (Example A-1B)', 'da', { sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'W18X50' }, bolts: { n: 5, d: 0.875 }, ang: { t: 0.625, lw: 3.5, lo: 5, gw: 2.25, go: 3.5725, lev: 1.25 } }, [75, 60], [50, 40],
  [['bg.Rc', 182, 122], ['bt2.fv', 12.5, 8.32], ['bt2.fT', 9.81, 6.54], ['bs.Rc', 244, 163], ['py.Rc', 543, 362], ['pr.Rc', 348, 232], ['pt.Rc', 815, 542], ['pn.Rc', 581, 387], ['pb.Rc', 368, 245], ['pa.RcL', 559, 373], ['pa.RcU', 542, 362], ['pi.ck', 0.0531, 0.0531, 0.03], ['bw.RcU', 159, 106]]);
both('Steel Connection: double angle, welded to the support (Example A-2A)', 'da', { sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'W36X231' }, bolts: { n: 8 }, ang: { t: 0.375, lw: 3.5, lo: 4, gw: 2.125, out: 'weld', wo: 5, lev: 1.25 } }, [226], [151],
  [['wo.Ri', 318, 212], ['wo.Rc', 278.9, 185.9, 0.002], ['py.Rc', 528, 352], ['pr.Rc', 363, 242], ['pb.Rc', 380, 253], ['bg.Rc', 286, 190]]);
both('Steel Connection: double angle on a coped beam (Example A-4)', 'da', { sup: { type: 'gw', shape: 'W21X62' }, beam: { shape: 'W18X50', ct: 4, dct: 2 }, bolts: { n: 3, y1: 3.25 }, ang: { t: 0.25, lw: 3.5, lo: 5, gw: 2.375, go: 3, lev: 1.25 } }, [60], [40],
  [['pr.Rc', 85.9, 57.3], ['bs.Rc', 96.4, 64.1], ['bf.Zc', 42.5], ['bf.Sc', 23.4], ['bf.Mn', 1870], ['bf.Rc', 374, 249], ['by.Rc', 170, 113]]);
both('Steel Connection: double angle, welded to the beam (Example A-5)', 'da', { sup: { type: 'gw', shape: 'W21X62' }, beam: { shape: 'W18X50', ct: 4, dct: 2 }, bolts: { n: 3, y1: 3.625 }, ang: { t: 0.25, lw: 3.5, lo: 4, web: 'weld', ww: 3, go: 2.75, lev: 1.25 } }, [60], [40],
  [['wa.Rc', 110, 73.5], ['bs.Rc', 96.4, 64.1], ['bb.Rc', 119, 79.0], ['by.Rc', 170, 113]]);
const cope = (name, shape, b, V, L) => both(`Steel Connection: coped beam, ${name}`, 'da', { sup: { type: 'gw', shape: 'W40X277' }, beam: Object.assign({ shape, sb: 0.5 }, b), bolts: { n: 2, y1: b.dct + 1.5 }, ang: { t: 0.25, lw: 3.5, lo: 5, gw: 2.5, go: 2.75, lev: 1.25 } }, [V], [V / 1.5], L);
cope('one flange, W21X62 (Example A-6)', 'W21X62', { ct: 9, dct: 8 }, 60, [['bf.k1', 3.47], ['bf.Zc', 32.2, null, 0.02], ['bf.Mn', 1230], ['bf.Rc', 116, 77.2], ['by.Rc', 156, 104]]);
cope('one flange, W21X73 (Example A-6)', 'W21X73', { ct: 9, dct: 8 }, 60, [['bf.Mn', 1590, null, 0.02], ['bf.Rc', 150, 100, 0.02], ['by.Rc', 180, 120]]);
cope('both flanges, W16X40 (Example A-7)', 'W16X40', { ct: 9.5, dct: 3.5, cb: 9.5, dcb: 2 }, 30, [['bf.Cb', 1.94], ['bf.Rc', 37.9, 25.2]]);
cope('one flange, W12X40 (Example A-8)', 'W12X40', { ct: 5, dct: 2 }, 50, [['bf.k1', 5.70], ['bf.Rc', 104, 68.9]]);
both('Steel Connection: shear end plate (Example A-11A)', 'ep', { sup: { type: 'gw', shape: 'W21X62' }, beam: { shape: 'W18X50', sb: 0, under: 0, ct: 4, dct: 2 }, bolts: { n: 3, y1: 3.25 }, plate: { t: 0.25, b: 8, g: 5.5, w: 3, lev: 1.25 } }, [60], [40],
  [['py.Rc', 128, 85.3], ['pr.Rc', 86.3, 57.5], ['pb.Rc', 93.8, 62.5], ['bs.Rc', 96.4, 64.1], ['wa.Rc', 67.9, 45.3]]);
both('Steel Connection: shear end plate with an axial force (Example A-11B)', 'ep', { sup: { type: 'cf', shape: 'W14X90' }, beam: { shape: 'W18X50', sb: 0, under: 0, ct: 0, dct: 0 }, bolts: { n: 5, d: 0.875, y1: 3 }, plate: { t: 0.5, b: 8.5, g: 5.5, w: 3, lev: 1.25 } }, [75, 60], [50, 40],
  [['bs.Rc', 241, 161], ['bt2.fT', 8.36, 5.57], ['py.Rc', 435, 290], ['pr.Rc', 278, 186], ['pb.Rc', 306, 204]]);

both('Steel Connection: bolted flange plates (Example B-1)', 'bfp', { sup: { shape: 'W14X99' }, beam: { shape: 'W18X50' } }, [42, 0, 252], [28, 0, 168],
  [['ff.T', 161, 108], ['fb.Rc', 318 * 12, 211 * 12], ['fv.P', 168, 112], ['fv.Rc', 194, 130, 0.02], ['bg.Rc', 71.2, 47.5], ['py.Rc', 101, 67.3], ['pr.Rc', 65.9, 43.9], ['pb.Rc', 82.2, 54.9], ['wp.Rc', 100, 66.8], ['sw.Rc', 410, 273], ['ty.Rc', 237, 157], ['tr.Rc', 183, 122], ['tb.Rco', 381, 254], ['tb.Rcs', 300, 200], ['fk.Rco', 294, 197], ['tc.Rc', 237, 157], ['cf.Rc', 171, 114], ['cy.Rc', 186, 124], ['cc.Rc', 233, 155]]);
test('Steel Connection: web yielding and crippling of W24X55 (Example J.7)', () => { const p = W.SharedAiscW.get('W24X55'), C = W.SCChecks.ctx('LRFD', {}).check('t', 'sup', '', ''); near(W.SCColumn.crippling(C, p, 50, 7.5, false) * 0.75, 212, 0.015, 'crippling'); });

// ---- the end-plate yield lines, against the work of the mechanism itself ----
// P: nodes [x, y, w]; F: flat facets; held: edges beyond which the plate does not move. The work per unit mp and unit rotation of the beam.
function work(P, F, held) {
  const grad = f => { const [a, b, c] = f.slice(0, 3).map(i => P[i]), x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2], D = x1 * y2 - x2 * y1; return [(z1 * y2 - z2 * y1) / D, (x1 * z2 - x2 * z1) / D]; };
  const g = F.map(grad), E = new Map(); F.forEach((f, k) => f.forEach((a, i) => { const b = f[(i + 1) % f.length], key = a < b ? `${a}-${b}` : `${b}-${a}`; if (!E.has(key)) E.set(key, []); E.get(key).push(k); }));
  let s = 0; E.forEach((ks, key) => { const [a, b] = key.split('-').map(Number), g0 = g[ks[0]], g1 = ks[1] != null ? g[ks[1]] : held.includes(key) ? [0, 0] : null; if (g1) s += Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) * Math.hypot(g0[0] - g1[0], g0[1] - g1[1]); }); return s;
}
const panel = (B, g, p, s, h) => 2 * work([[0, 0, 0], [B / 2, 0, 0], [B / 2, p, h], [g / 2, p, h], [0, p + s, 0], [B / 2, p + s, 0]], [[0, 1, 2, 3], [0, 3, 4], [4, 3, 2, 5]], ['0-1', '0-4', '4-5']) / 4;
test('Steel Connection: yield lines of the extended end plate and the column flange, by virtual work', () => {
  const b = 8.5, g = 5.5, pf = 1.75, h1 = 15, h0 = 18.9, s = Math.sqrt(b * g) / 2; near(panel(b, g, pf, s, h1) + (2 * h0 / pf - 1) * b / 4, W.SCMoment.plateY({ b, g, pfi: pf, pfo: pf, h0, h1 }).Y, 1e-9, 'end plate');
  for (const [B, gg, c] of [[14.6, 5.5, 4.07], [14.6, 4, 3.75], [10, 5.5, 5]]) {
    const s0 = Math.sqrt(B * gg) / 2, H = h1 + c, cf = (m, q) => 2 * work([[0, -q, 0], [B / 2, -q, 0], [B / 2, 0, h1], [gg / 2, 0, h1], [0, m * c, 0], [gg / 2, c, H], [B / 2, c, H], [0, c + q, 0], [B / 2, c + q, 0]], [[0, 3, 2, 1], [0, 4, 3], [3, 4, 5], [4, 7, 5], [5, 7, 8, 6], [3, 5, 6, 2]], ['0-1', '0-4', '4-7', '7-8']) / 4;
    let best = Infinity; for (let m = 0.05; m < 1; m += 0.05) for (let q = 0.7; q < 1.3; q += 0.05) best = Math.min(best, cf(m, q * s0)); near(best, W.SCMoment.flangeY({ b: B, g: gg, h0: H, h1, c0: c }).Y, 1e-6, 'column flange, the least of the patterns');
    const ts = 0.5, ps = (c - ts) / 2; near(panel(B, gg, ps, s0, h1) + panel(B, gg, ps, s0, H), W.SCMoment.flangeY({ b: B, g: gg, h0: H, h1, c0: c, ts }).Y, 1e-9, 'stiffened column flange');
  }
});
test('Steel Connection: extended end plate, by hand', () => {   // W18X50 (d 18.0, tf 0.570) on W14X99, 7/8 A325: h0 = 18 + 1.75 - 0.285, h1 = 18 - 0.855 - 1.75; Pt = 90 x 0.6013
  const d = d1('eep', { sup: { shape: 'W14X99' } }, 42, 0, 'LRFD', 180); near(st(d, 'et.h0'), 19.465, 1e-6, 'h0'); near(st(d, 'et.h1'), 15.395, 1e-6, 'h1'); near(st(d, 'et.Rc'), 0.75 * 2 * 90 * Math.PI * 0.875 ** 2 / 4 * (19.465 + 15.395), 1e-6, 'bolts'); near(st(d, 'ff.T'), 180 * 12 / 17.43, 1e-6, 'flange force');
});
test('Steel Connection: column at its end, opposite beam, axial force and stiffeners', () => {
  const o = { sup: { shape: 'W14X99' } }, far = d1('dwf', o, 30, 0, 'LRFD', 200), at = (x, MM, r) => { const c = M.connection('dwf', Object.assign({}, o, x)); c.loads = [M.load('x', Object.assign({ V: 30, M: MM }, r))]; return R.design(c, 'LRFD'); };
  near(st(at({ sup: { shape: 'W14X99', top: 3 } }, 200), 'cf.Rn'), st(far, 'cf.Rn') / 2, 1e-9, 'flange bending halves within 10 tf of the end'); near(st(at({ sup: { shape: 'W14X99', top: 3 } }, 200), 'cy.Rn'), 50 * 0.485 * (2.5 * 1.38 + 0.57), 1e-3, 'yielding 2.5k + lb');
  assert.ok(!far.checks.some(k => k.id === 'cb')); const two = at({}, 200, { M2: 200 }); assert.ok(two.checks.some(k => k.id === 'cb')); assert.equal(st(two, 'pz.V'), 0); near(st(at({}, 200, { M2: -200 }), 'pz.V'), 2 * st(far, 'pz.V'), 1e-9, 'moments that add');
  near(st(at({}, 200, { Pc: 0.7 * 50 * 29.1 }), 'pz.Rn') / st(far, 'pz.Rn'), 0.7, 1e-6, '1.4 - 0.7'); near(st(at({}, 0, { N: 60 }), 'ff.T'), 30, 1e-9, 'half of the axial force');
  const s = at({ col: { stiff: true, bs: 4, ts: 0.5, clip: 0.75, full: true } }, 260); near(st(s, 'cf.Rs'), 0.9 * 50 * 2 * 3.25 * 0.5, 1e-9, 'stiffener strength'); near(st(s, 'sf.P'), 260 * 12 / 17.43 - 0.9 * 6.25 * 50 * 0.78 ** 2, 1e-6, 'left for the stiffeners');
});
test('Steel Connection: slip-critical bolts by hand', () => { const c = M.connection('da'); c.bolts.type = 'SC'; c.bolts.surf = 'B'; c.loads = [M.load('x', { V: 60 })]; const d = R.design(c, 'LRFD'); near(st(d, 'sl2.rs'), 0.5 * 1.13 * 28 * 2, 1e-9, 'r'); near(st(d, 'sl2.Rc'), 4 * 0.5 * 1.13 * 28 * 2, 1e-9, 'four bolts, phi 1.00'); near(st(R.design(c, 'ASD'), 'sl2.Rc'), 4 * 0.5 * 1.13 * 28 * 2 / 1.5, 1e-9, 'ASD'); });

test('Steel Connection: the project, its file and pasted loads', () => {
  const P = M.defaults(); assert.equal(P.conns.length, 1); M.add(P, M.connection('bfp')); assert.equal(P.conns[1].mark, 'C2'); const Q = M.fromFile(JSON.parse(JSON.stringify(M.toFile(P)))).project; assert.equal(JSON.stringify(Q), JSON.stringify(P));
  assert.throws(() => M.normalize({ schema: 'grsibs.project' })); assert.throws(() => M.normalize({ schema: M.SCHEMA, v: 99 })); const K = M.normalize({ schema: M.SCHEMA, v: 1, conns: [{ id: 'c1', kind: 'da', later: 5 }] }); assert.equal(K.conns[0].later, 5); assert.equal(K.conns[0].beam.shape, 'W18X50');
  const L = M.parseLoads('Combo\tV\tN\n1.4D\t10\t-5\n1.2D+1.6L\t1,234.5\t(12)\n\nbad\tx\t1\n7;8', ['V', 'N']); assert.deepEqual(JSON.parse(JSON.stringify(L.rows.map(r => [r.name, r.V, r.N]))), [['1.4D', 10, -5], ['1.2D+1.6L', 1234.5, -12], ['Row 3', 7, 8]]); assert.deepEqual([...L.bad], [5]);
});
test('Steel Connection: the governing load row, and sizes that pass', () => {
  const c = M.connection('spl'); c.loads = [M.load('a', { V: 20 }), M.load('b', { V: 45 }), M.load('c', { V: 10, N: 25 })]; const d = R.design(c, 'LRFD'); assert.equal(d.checks.find(k => k.id === 'py').at, 1); assert.equal(d.checks.find(k => k.id === 'pt').at, 2); assert.equal(d.rows.length, 3); assert.ok(d.rows[1].ratio > d.rows[0].ratio);
  for (const k of Object.keys(M.KINDS)) { const q = M.connection(k), d0 = R.design(q, 'LRFD'); assert.equal(d0.status, 'pass', `${k}: ${d0.err} ${d0.worst && d0.worst.label} ${d0.ratio} ${d0.limits.filter(l => !l.ok).map(l => l.label)}`); const s = R.size(q, 'LRFD'); assert.ok(s.length, k + ' has sizes'); s.forEach(x => assert.equal(R.design(x.c, 'LRFD').status, 'pass')); }
});
test('Steel Connection: every step is finite over many inputs, both methods', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)]; let n = 0;
  for (let i = 0; i < 700; i++) {
    const kind = pick(Object.keys(M.KINDS).filter(k => M.KINDS[k].fam !== 'hss')), mom = M.KINDS[kind].fam === 'moment', c = M.connection(kind); c.beam.shape = pick(['W12X26', 'W16X50', 'W18X50', 'W21X62', 'W24X84', 'W36X231']); c.sup.type = mom ? 'cf' : pick(['cf', 'cw', 'gw']); c.sup.shape = pick(['W14X90', 'W14X132', 'W21X62', 'W30X99', 'W12X65']); c.sup.top = pick([null, 0, 6]); c.sup.drop = pick([0, 2]);
    if (kind !== 'eep' && rnd() < 0.4) { c.beam.ct = 4; c.beam.dct = 2; if (rnd() < 0.4) { c.beam.cb = 4; c.beam.dcb = 1.5; } } else { c.beam.ct = c.beam.dct = 0; }
    Object.assign(c.bolts, { d: pick(M.SIZES).d, grp: pick(['A', 'B']), thr: pick(['N', 'X']), type: pick(['brg', 'SC']), surf: pick(['A', 'B']), hole: pick(['STD', 'SSLT']), def: rnd() < 0.5, n: 2 + Math.floor(rnd() * 6), nc: mom ? 1 : pick([1, 2]) }); c.plate.a = pick([2.5, 3, 4.5, 9]); c.plate.t = pick([0.25, 0.375, 0.5]); c.ang.web = pick(['bolt', 'weld']); c.ang.out = pick(['bolt', 'weld']); c.ang.gw = pick([2.25, 3.5]); c.col.stiff = rnd() < 0.5; c.col.full = rnd() < 0.7; c.col.dbl = pick([0, 0.5]); c.col.inel = rnd() < 0.3; c.fp.weld = pick(['fillet', 'cjp']); c.epm.weld = pick(['fillet', 'cjp']);
    c.loads = [M.load('1', { V: 100 * rnd(), N: pick([0, 60 * (rnd() - 0.5)]), M: mom ? 500 * (rnd() - 0.5) : 0, M2: mom ? 200 * (rnd() - 0.5) : 0, Pc: 900 * rnd() }), M.load('2', { N: 20 }), M.load('3', { V: 30, M: mom ? 90 : 0 })];
    const d = R.design(c, pick(['LRFD', 'ASD'])); if (d.err) { assert.match(d.err, /past the end of the beam|deeper than/, `${kind}: ${d.err}`); continue; } n++;
    d.checks.forEach(k => { assert.ok(k.ratio == null || k.ratio >= 0, k.id); k.steps.forEach(s => { assert.ok(typeof s.value === 'number' && isFinite(s.value), `${kind} ${s.id} ${s.value}`); assert.ok(!/NaN|undefined|Infinity|null/.test([s.label, s.sym, s.eq, s.sub, s.note].join(' ')), `${kind} ${s.id}: ${s.eq} ${s.sub} ${s.note}`); }); });
    d.limits.forEach(l => assert.ok(!/NaN|undefined|Infinity|null/.test(`${l.label} ${l.val} ${l.lim}`), `${kind} ${l.label} ${l.val} ${l.lim}`));
  }
  assert.ok(n > 400, `${n} worked`);
});
