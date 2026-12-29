// Section Property Calculator (2026-12-29): AISC tabulated values of a single shape (SPTAB), plastic moment with a yield stress for each part (SPMP), a composite
// section at n and 3n (SPN3), the AASHTO weld basis (SPAW). Hand values are worked here from the dimensions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const TXT = fs.readFileSync(path.join(ROOT, 'Section Property Calculator.html'), 'utf8'), ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'shared/section-fea.js'), 'utf8'), ctx);
{ const i0 = TXT.indexOf('<script>\n/* AISC Shapes Database v16.0'), i1 = TXT.indexOf('/* SPC-ENGINE-END */'); vm.runInContext(TXT.slice(i0 + 8, i1) + '\n;globalThis.__SPC = SPC;', ctx); }
const SPC = ctx.__SPC, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t * Math.max(1e-12, Math.abs(b)), `${m}: ${a} vs ${b}`);
const mk = (type, p, o = {}) => ({ id: 'a', lbl: (o.id || 'a').toUpperCase(), type, p, x: 0, y: 0, rot: 0, mir: false, n: 1, hole: false, useTab: false, ...o });
const an = (parts, set) => SPC.analyze({ parts, settings: { tol: 0.001, ...set }, contacts: { off: [] } }), sh = (fam, name, o) => mk('shape', { fam, name }, o);

test('SPTAB: a single shape set to "Use AISC tabulated" has the tabulated Z, J and C_w; not set, turned by an odd angle, or with another part: the tool\'s own', () => {
  const r = SPC.shapeRec('W', 'W14X90');
  for (const fea of [false, true]) { const R = an([sh('W', 'W14X90', { useTab: true })], { fea }); assert.deepEqual([R.Zx, R.Zy, R.Z1, R.Z2, R.tors.J, R.tors.Cw], [r.Zx, r.Zy, r.Zx, r.Zy, r.J, r.Cw]); near(R.tab1.Zx, 154.2288, 1e-6, 'plate model Z_x kept'); assert.ok(R.tors.tab.J > 3.8 && R.tors.tab.J < 4.2); }
  const S = an([sh('W', 'W14X90', { useTab: true, rot: 90 })]); assert.deepEqual([S.Zx, S.Zy, S.Z1, S.Z2], [r.Zy, r.Zx, r.Zx, r.Zy]);
  const t = an([sh('W', 'W14X90', { useTab: true, rot: 30 })]); near(t.Z1, 154.2288, 1e-6, 'turned 30°: Z worked'); assert.equal(t.tors.J, r.J);
  assert.ok(!an([sh('W', 'W14X90')]).tab1); assert.ok(!an([sh('W', 'W14X90', { useTab: true }), mk('plate', { b: 14.5, t: 0.5 }, { id: 'b', y: 7.25 })]).tab1);
  const s = an([sh('S', 'S12X35', { useTab: true })]); assert.equal(s.tors.Cw, SPC.shapeRec('S', 'S12X35').Cw); assert.ok(!s.tors.cwHigh && !s.tors.warn.some(w => /C_w/.test(w)), 'no "C_w is high" warning with the tabulated value');
  const L = an([sh('L', 'L6X6X1/2', { useTab: true })]); assert.equal(L.tors.J, SPC.shapeRec('L', 'L6X6X1/2').J); near(L.Zx, an([sh('L', 'L6X6X1/2')]).Zx, 1e-12, 'angles have no tabulated Z here'); const h = an([sh('HSSR', 'HSS6X6X1/2', { useTab: true })]); assert.equal(h.tors.J, 81.1); assert.equal(h.tors.Cw, null);
});
test('SPMP: one material: F_y Z; hybrid girder; a hole; the tabulated Z', () => {
  const R = an([sh('W', 'W14X90')]); for (const [d, Z] of [['x', R.Zx], ['y', R.Zy]]) for (const c of [1, -1]) near(SPC.plasticMoment(R, 50, d, c).Mp, 50 * Z, 1e-9, d + c);
  const H = an([mk('plate', { b: 0.5, t: 40 }, { id: 'w' }), mk('plate', { b: 12, t: 1 }, { id: 't', y: 20.5, Fy: 70 }), mk('plate', { b: 12, t: 1 }, { id: 'b', y: -20.5, Fy: 70 })]); near(SPC.plasticMoment(H, 50, 'x', 1).Mp, 70 * 12 * 41 + 50 * 0.5 * 40 * 40 / 4, 1e-9, 'flanges 70, web 50 ksi: 34,440 + 10,000');
  const P = an([mk('plate', { b: 4, t: 10 }), mk('plate', { b: 1, t: 10 }, { id: 'h', hole: true })]); near(SPC.plasticMoment(P, 36, 'x', 1).Mp, 36 * 3 * 100 / 4, 1e-9, '3 × 10 net');
  near(SPC.plasticMoment(an([sh('W', 'W14X90', { useTab: true })]), 50, 'x', 1).Mp, 50 * 157, 1e-12, 'tabulated Z_x = 157');
  const no = SPC.plasticMoment(an([mk('plate', { b: 1, t: 1 }), mk('plate', { b: 1, t: 1 }, { id: 'b', y: 1, n: 0.1 })]), 50, 'x', 1); assert.equal(no.ok, false); assert.deepEqual([...no.need], ['B']);
});
test('SPMP: composite girder, neutral axis in the slab, in the web, and the slab in tension (AASHTO LRFD 10th Ed. Art. D6.1)', () => {
  const W = SPC.shapeRec('W', 'W21X62'), As = 2 * W.bf * W.tf + (W.d - 2 * W.tf) * W.tw, slab = (b, t, fc) => an([sh('W', 'W21X62', { id: 'w' }), mk('plate', { b, t }, { id: 's', y: W.d / 2 + t / 2, n: 0.125, fc })]);
  const T = 50 * As, a = T / (0.85 * 4 * 84), m = SPC.plasticMoment(slab(84, 7, 4), 50, 'x', 1); near(m.Mp, T * (W.d / 2 + 7 - a / 2), 1e-9, 'slab 84 × 7'); near(m.c, W.d / 2 + 7 - a, 1e-9, 'neutral axis'); near(m.C, m.T, 1e-9, 'C = T');
  // slab 20 × 4, f'c = 4: C_s = 272 kip < T; the neutral axis is y0 below the top flange, in the web: 2 F_y (A_f + t_w x) = T - C_s
  const Cs = 0.85 * 4 * 20 * 4, x = ((T - Cs) / 100 - W.bf * W.tf) / W.tw, yN = W.d / 2 - W.tf - x, q = SPC.plasticMoment(slab(20, 4, 4), 50, 'x', 1), hw = W.d - 2 * W.tf; assert.ok(x > 0);
  const Mh = Cs * (W.d / 2 + 2 - yN) + 50 * (W.bf * W.tf * (W.d / 2 - W.tf / 2 - yN) + W.tw * x * x / 2 + W.tw * (hw - x) ** 2 / 2 + W.bf * W.tf * (yN + W.d / 2 - W.tf / 2)); near(q.c, yN, 1e-9, 'neutral axis in the web'); near(q.Mp, Mh, 1e-9, 'M_p, neutral axis in the web');
  near(SPC.plasticMoment(slab(84, 7, 4), 50, 'x', -1).Mp, 50 * an([sh('W', 'W21X62')]).Zx, 1e-9, 'slab in tension: the steel alone');
});
test('SPN3: steel alone, 3n and n', () => {
  const W = SPC.shapeRec('W', 'W21X62'), As = 2 * W.bf * W.tf + (W.d - 2 * W.tf) * W.tw, P = [sh('W', 'W21X62', { id: 'w' }), mk('plate', { b: 84, t: 7 }, { id: 's', y: W.d / 2 + 3.5, n: 0.125 })], c = SPC.compositeNs({ parts: P, settings: { tol: 0.001 }, contacts: { off: [] } }, 3), Is = an([P[0]]).Ix;
  const I = n => { const Ac = 84 * 7 * n, y = W.d / 2 + 3.5; return [Is + 84 * 343 / 12 * n + As * Ac / (As + Ac) * y * y, Ac * y / (As + Ac)]; };
  near(c.steel.Ix, Is, 1e-12, 'steel'); for (const [r, n, l] of [[c.lt, 0.125 / 3, '3n'], [c.st, 0.125, 'n']]) { near(r.Ix, I(n)[0], 1e-9, l + ' I_x'); near(r.cy, I(n)[1], 1e-9, l + ' ȳ'); } assert.deepEqual([c.yt, c.yb, c.ct, [...c.con].join()], [W.d / 2, -W.d / 2, W.d / 2 + 7, 'S']);
  assert.equal(SPC.compositeNs({ parts: [P[0]], settings: {}, contacts: { off: [] } }, 3), null);
});
test('SPAW: AASHTO basis φ_e2 = 0.80 (Eq. 6.13.3.2.4-1); the default joint throat from Table 6.13.3.4-1 by the thicker part', () => {
  const i = TXT.indexOf('const WELD_PHI = '), f = vm.runInNewContext('const isNum = v => typeof v === "number" && isFinite(v); let C, L; const connIn = () => C, sfIn = () => L; ' + TXT.slice(i, TXT.indexOf('\n', i)) + '\n' + TXT.slice(TXT.indexOf('function connCheck('), TXT.indexOf('\n}', TXT.indexOf('function connCheck(')) + 2) + '; (c, b, q) => { C = c; L = { basis: b }; return connCheck("k", q); }');
  const w = { type: 'weld', nw: 2, Fexx: 70, w: 0.3125 }; near(f(w, 'AASHTO', 8).unit, 0.6 * 0.80 * 70 * 0.707, 1e-12, 'AASHTO: 23.755 ksi'); near(f(w, 'LRFD', 8).unit, 0.75 * 0.6 * 70 * 0.707, 1e-12, 'AISC LRFD: 22.27, as before'); near(f(w, 'ASD', 8).unit, 0.6 * 70 * 0.707 / 2, 1e-12, 'AISC ASD: 14.85, as before'); near(f(w, 'AASHTO', 8).wreq, 8 / (2 * 23.7552), 1e-9, 'w_req = 0.168 in');
  const R = an([mk('plate', { b: 10, t: 0.5 }, { id: 'x' }), mk('plate', { b: 12, t: 1 }, { id: 'y', y: 0.75 })]), k = SPC.pairKey('x', 'y'), T = b => SPC.feaThroat({ contacts: { off: [], edge: { [k]: null } }, sf: { basis: b } }, k, R.parts[0], R.parts[1]); assert.equal(T('AASHTO').w, 0.3125); assert.equal(T('LRFD').w, 0.1875);
});
