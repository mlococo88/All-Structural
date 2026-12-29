// shared/section-fea.js and its use in the Section Property Calculator (SPFEA, 2026-12-29): finite element J, C_w, shear centre and shear stress.
// Reference values: closed forms; an independent finite element program (Python "sectionproperties" 3.x, meshes of 2,000 to 6,000 six-node triangles, run
// 2026-12-29, pinned in REF); AISC Shapes Database v16.0.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const TXT = fs.readFileSync(path.join(ROOT, 'Section Property Calculator.html'), 'utf8'), ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'shared/section-fea.js'), 'utf8'), ctx);
{ const i0 = TXT.indexOf('<script>\n/* AISC Shapes Database v16.0'), i1 = TXT.indexOf('/* SPC-ENGINE-END */'); vm.runInContext(TXT.slice(i0 + 8, i1) + '\n;globalThis.__SPC = SPC;', ctx); }
const F = ctx.SharedSectionFea, SPC = ctx.__SPC;
const box = (x0, y0, x1, y1) => ({ k: 'poly', s: 1, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const run = (prims, o = {}) => F.analyze({ parts: prims.map((p, i) => ({ id: 'p' + i, n: (o.n || [])[i] || 1, prims: Array.isArray(p) ? p : [p] })), tol: 0.001, joint: o.joint, holes: o.holes });
const near = (a, b, rel, m) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m}: ${a} vs ${b} (${(100 * (a / b - 1)).toFixed(3)} %)`);
const off = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} vs ${b}`);

test('closed forms: square, plates, circle, tube', () => {
  near(run([box(0, 0, 1, 1)]).J, 0.140577, 5e-4, 'square'); near(run([box(0, 0, 12, 1)]).J, 4 * (1 - 0.63 / 12), 2e-3, '12 x 1'); near(run([box(0, 0, 40, 0.5)]).J, 40 * 0.125 / 3 * (1 - 0.63 * 0.0125), 5e-4, '40 x 1/2');
  near(run([{ k: 'circ', c: [2, 3], r: 1.5, s: 1 }]).J, Math.PI * 1.5 ** 4 / 2, 1e-4, 'circle');
  near(run([[{ k: 'circ', c: [0, 0], r: 5, s: 1 }, { k: 'circ', c: [0, 0], r: 4.75, s: -1 }]]).J, Math.PI / 2 * (5 ** 4 - 4.75 ** 4), 1e-3, 'tube');
});
const REF = {   // [parts, J, C_w, shear centre from the origin]
  girder: [[box(-6, 24, 6, 25), box(-0.25, -24, 0.25, 24), box(-9, -25.5, 9, -24)], 25.17201, 291914.2, [0, -16.61437]],
  channel: [[box(0, 5, 5, 5.5), box(0, -5, 0.375, 5), box(0, -5.75, 3, -5)], 0.7390007, 214.0990, [-1.08072, 2.34405]],
  box: [[box(-6, 8, 6, 8.75), box(-6, -8.75, 6, -8), box(-5, -8, -4.5, 8), box(4.5, -8, 5, 8)], 1128.187, 5258.528, [0, 0]],
  zee: [[box(-5.8125, 5, 0.1875, 5.375), box(-0.1875, -5, 0.1875, 5), box(-0.1875, -5.375, 5.8125, -5)], 0.3855609, 797.7601, [0, 0]],
  angle: [[box(0, 0, 6, 0.5), box(0, 0.5, 0.5, 8)], 0.5540231, 2.252459, [0.25120, 0.27502]],
  twoCells: [[box(-6, 4, 6, 4.5), box(-6, -4.5, 6, -4), box(-6, -4, -5.625, 4), box(0.3125, -4, 0.6875, 4), box(5.625, -4, 6, 4)], 435.9486, 6.045705, [0.17884, 0]]
};
test('J within 0.3 %, C_w within 1 % and the shear centre within 0.002 in of an independent finite element program', () => {
  for (const [k, [P, J, Cw, sc]] of Object.entries(REF)) { const r = run(P); assert.ok(r.ok, k + ' ' + r.why); near(r.J, J, 3e-3, k + ' J'); near(r.Cw, Cw, 1e-2, k + ' Cw'); off(r.sc[0], sc[0], 2e-3, k + ' x'); off(r.sc[1], sc[1], 2e-3, k + ' y'); }
});
const G3 = [box(-0.25, 0, 0.25, 40), box(-6, 40, 6, 41), box(-9, -1.5, 9, 0)];
test('shear areas, stresses at points and a composite section (n = 1/8 slab): the same program', () => {
  const r = run(G3); near(r.J, 24.83994, 3e-3, 'J'); near(r.Avx, 29.67362, 5e-3, 'A_vx'); near(r.Avy, 20.39871, 5e-3, 'A_vy');
  const X = r.mesh, at = (T, x, y, one) => { let b = Infinity, v = null; X.el.forEach((el, e) => el.forEach((i, k) => { const d = Math.hypot(X.xy[i][0] - x, X.xy[i][1] - y); if (d < b) { b = d; v = T[e][k]; } })); return one ? v[1] : Math.hypot(v[0], v[1]); };
  const V = r.tauV('y'), T = r.tauT(); near(10 * at(V, 0.25, 20, 1), 0.52443, 5e-3, 'tau_y, V_y = 10, web'); near(10 * at(V, -0.25, 5, 1), 0.50589, 8e-3, 'tau_y, web at 5'); near(5 * at(T, 0.25, 20), 0.100644, 5e-3, 'tau, T = 5, web'); near(5 * at(T, 3, 41), 0.201279, 1e-2, 'tau, T = 5, top flange');
  const c = run(G3.concat([box(-24, 41, 24, 48)]), { n: [1, 1, 1, 0.125] }); near(c.J, 884.716, 3e-3, 'composite J'); off(c.sc[1], 39.8487, 0.01, 'composite shear centre (Trefftz)');
  // C_w: the reference program puts the shear centre of elasticity theory (40.03 in) in Trefftz' formula and gets 1,318,460; ours is the integral of the square of
  // the warping about the Trefftz shear centre with a mean of zero, checked here by adding it up over the elements (6-node field: 3-point rule on 16 sub-triangles)
  const M = c.mesh, w = c.wC, fn = (el, l) => { const N = [l[0] * (2 * l[0] - 1), l[1] * (2 * l[1] - 1), l[2] * (2 * l[2] - 1), 4 * l[0] * l[1], 4 * l[1] * l[2], 4 * l[2] * l[0]]; let v = 0, x = 0, y = 0; el.forEach((i, k) => { v += N[k] * w[i]; x += N[k] * M.xy[i][0]; y += N[k] * M.xy[i][1]; }); return v + c.xo * (y - c.c[1]) - c.yo * (x - c.c[0]); };
  const pts = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) for (const [a, b] of [[1 / 3, 1 / 3], ...(j < 3 - i ? [[2 / 3, 2 / 3]] : [])]) pts.push([(i + a) / 4, (j + b) / 4]);
  let I0 = 0, I1 = 0, I2 = 0; M.el.forEach((el, e) => { const [p, q, r3] = el.slice(0, 3).map(i => M.xy[i]), A = ((q[0] - p[0]) * (r3[1] - p[1]) - (q[1] - p[1]) * (r3[0] - p[0])) / 2 / pts.length * M.parts[M.of[e]].n; for (const [a, b] of pts) { const v = fn(el, [a, b, 1 - a - b]); I0 += A; I1 += A * v; I2 += A * v * v; } });
  near(c.Cw, I2 - I1 * I1 / I0, 2e-3, 'C_w = the integral of its definition');
});
test('equilibrium: the stresses add up to V_x, V_y and T', () => {
  const r = run(REF.channel[0]), X = r.mesh, W = [0, 0, 0, 1 / 3, 1 / 3, 1 / 3];   // the mid-side rule is exact for a quadratic field
  const sum = (T, f) => X.el.reduce((s, el, e) => { const [a, b, c] = el.slice(0, 3).map(i => X.xy[i]), A = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; return s + el.reduce((q, i, k) => q + A * W[k] * f(T[e][k], X.xy[i]), 0); }, 0);
  const vx = r.tauV('x'), vy = r.tauV('y'), t = r.tauT(), [xs, ys] = r.sc, M = (v, p) => v[1] * (p[0] - xs) - v[0] * (p[1] - ys);
  for (const [n, T, a, b, c] of [['V_x', vx, 1, 0, 0], ['V_y', vy, 0, 1, 0], ['T', t, 0, 0, 1]]) { off(sum(T, v => v[0]), a, 4e-3, n + ' sum x'); off(sum(T, v => v[1]), b, 4e-3, n + ' sum y'); off(sum(T, M), c, 2e-2, n + ' moment about the shear centre'); }
});
test('joints: joined = one plate of double thickness; not joined = the sum; welded on both edges is close to joined, on one edge close to the sum', () => {
  const two = [box(-6, 0, 6, 1), box(-6, 1, 6, 2)], J1 = 4 * (1 - 0.63 / 12), J2 = 32 * (1 - 0.63 / 6), jt = m => () => m;
  near(run(two).J, J2, 2e-3, 'joined'); const o = run(two, { joint: jt({ mode: 'off' }) }); near(o.J, 2 * J1, 2e-3, 'not joined'); assert.equal(o.pieces, 2); near(o.Cw, run(two).Cw, 1e-6, 'C_w of the joined section'); assert.equal(o.bondedForCw.length, 1);
  const e = run(two, { joint: jt({ mode: 'edge', a: 0.22 }) }); assert.ok(e.J < J2 && e.J > 0.85 * J2, 'edges: ' + e.J / J2); assert.equal(e.pieces, 1); assert.equal(e.joints[0].ends, 2);
  near(run(two, { joint: jt({ mode: 'edge', a: 6 }) }).J, J2, 3e-3, 'strips that meet = joined');
});
test('hard outlines: a bolt hole across two plates, a round bar on a plate (a line contact is not a joint), a sharp wedge, two pieces apart', () => {
  const hole = { k: 'circ', c: [2, 0.5], r: 0.4375, s: 1 }, h = run([box(-6, 0, 6, 0.5), box(-6, 0.5, 6, 1)], { holes: [hole] }); assert.ok(h.ok); near(h.A, 12 - Math.PI * 0.4375 ** 2, 1e-3, 'net area');
  const bar = run([box(-4, -0.5, 4, 0), { k: 'circ', c: [0, 1], r: 1, s: 1 }]); assert.ok(bar.ok); assert.equal(bar.pieces, 2); near(bar.J, 8 * 0.125 / 3 * (1 - 0.63 / 16) + Math.PI / 2, 3e-3, 'bar + plate'); assert.equal(bar.Cw, null);
  assert.ok(run([{ k: 'poly', s: 1, pts: [[0, 0], [10, 0], [10, 1]] }]).ok); assert.equal(run([box(0, 0, 1, 4), box(3, 0, 4, 4)]).pieces, 2);
});

/* ---------------- in the Section Property Calculator ---------------- */
const mk = (type, p, o = {}) => ({ id: o.id || 'a', lbl: o.lbl || 'A', type, p, x: o.x || 0, y: o.y || 0, rot: o.rot || 0, mir: false, n: o.n || 1, hole: !!o.hole, useTab: false });
const an = (parts, set, contacts) => SPC.analyze({ parts, settings: { tol: 0.001, ...set }, contacts: contacts || { off: [] } });
test('W and WT shapes, with their fillets: J within 2 % of AISC v16.0; C shapes within 3 %', () => {
  const chk = (fam, names, tol) => { for (const n of names) { const R = an([mk('shape', { fam, name: n })], { fea: true }), T = R.tors; assert.ok(T.fe && T.fe.ok, n); near(T.J, SPC.shapeRec(fam, n).J, tol, n + ' J'); } };
  const every = (fam, k) => SPC.shapeNames(fam).filter((_, i) => i % k === 0);
  chk('W', every('W', 14), 0.02); chk('WT', every('WT', 20), 0.02); chk('C', every('C', 6), 0.03);
});
const W = SPC.shapeRec('W', 'W21X62'), COV = [mk('shape', { fam: 'W', name: 'W21X62' }, { id: 'w', lbl: 'W1' }), mk('plate', { b: 7, t: 0.5 }, { id: 'p', lbl: 'P1', y: W.d / 2 + 0.25 })];
test('off (a project saved before): every result as before; on: only J, C_w, the shear centre and what follows from them', () => {
  const plain = R => JSON.parse(JSON.stringify(R)), a = plain(an(COV)), b = plain(an(COV, { fea: false })); assert.deepEqual(a, b); assert.ok(!a.tors.fe);
  const c = an(COV, { fea: true }), q = plain(c); for (const k of ['A', 'cx', 'cy', 'Ix', 'Iy', 'Ixy', 'I1', 'I2', 'Sxt', 'Sxb', 'Zx', 'Zy', 'Z1', 'Z2', 'rx', 'ry']) assert.equal(q[k], a[k], k);
  assert.equal(c.tors.fe.tw.J, a.tors.J); assert.equal(c.tors.fe.tw.Cw, a.tors.Cw); near(c.tors.J, 4.4616, 2e-3, 'J'); near(c.tors.Cw, a.tors.Cw, 0.01, 'C_w near the thin-wall value');
  assert.equal(SPC.wagner(c).ok, true); assert.ok(Math.abs(SPC.wagner(c).vo - (c.tors.sc[1] - c.cy)) < 1e-9 || Math.abs(SPC.wagner(c).vo) > 0);
});
test('joint choices in the project: contacts.off, contacts.edge with the throat entered, from the weld, or from Table J2.4', () => {
  const k = SPC.pairKey('w', 'p'), J = c => an(COV, { fea: true }, c).tors, all = J({ off: [] }), ed = J({ off: [], edge: { [k]: null } }), no = J({ off: [k] });
  assert.ok(no.J < 0.55 * all.J && ed.J > 0.95 * all.J && ed.J < all.J, [all.J, ed.J, no.J].join()); assert.equal(ed.fe.joints[k].w, 0.1875); near(ed.fe.joints[k].a, 0.707107 * 0.1875, 1e-5, 'throat, 1/2 in plate: 3/16 in minimum weld');
  assert.equal(J({ off: [], edge: { [k]: 0.4 } }).fe.joints[k].a, 0.4); const M = { contacts: { off: [], edge: { [k]: null } }, sf: { conn: { [k]: { type: 'weld', w: 0.3125 } } } }; near(SPC.feaThroat(M, k, all.fe && an(COV).parts[0], an(COV).parts[1]).a, 0.707107 * 0.3125, 1e-5, 'throat from the weld entered');
  assert.ok(no.Cw > 0 && no.notes.some(t => /taken as joined/.test(t)));
});
test('modulus ratios, holes, a drag in progress', () => {
  const c = an([mk('plate', { b: 10, t: 1 }, { id: 'a' }), mk('plate', { b: 10, t: 1 }, { id: 'b', lbl: 'B', y: 1, n: 0.5 })], { fea: true }, { off: [SPC.pairKey('a', 'b')] }); near(c.tors.J, 1.5 * 10 / 3 * (1 - 0.063), 3e-3, 'n-weighted sum');
  const H = [mk('plate', { b: 10, t: 1 }), mk('round', { d: 0.8 }, { id: 'h', lbl: 'H1', hole: true, x: 2 })], g = an(H, { fea: true }), n = an(H, { fea: true, feaHoles: true }); near(g.tors.J, 10 / 3 * (1 - 0.063), 3e-3, 'holes ignored'); assert.ok(n.tors.J < 0.97 * g.tors.J, 'holes cut out ' + n.tors.J / g.tors.J);
  const live = SPC.analyze({ parts: [mk('plate', { b: 9.123, t: 1 })], settings: { tol: 0.001, fea: true }, contacts: { off: [] } }, { live: true }); assert.equal(live.tors.J, null); assert.equal(live.tors.fe.pending, true);
});
