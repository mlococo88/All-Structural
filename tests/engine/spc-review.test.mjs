// Section Property Calculator, review of 2026-12-29 (SPRV): checks against an independent finite element program, and the input checks added then.
// Reference: sectionproperties (Python, open source; meshes of 6-node triangles over the union of the parts' outlines, about 2,500 elements), run
// 2026-12-29 on the same outlines. A, I and S of 28 sections (Z of the 26 in one piece) agreed to 0.00 %; three are pinned here with their torsion results. The app's J, C_w
// and shear centre are thin-wall values, so they are compared with a tolerance that covers the known difference (stated at each check).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';

const TXT = fs.readFileSync(path.join(ROOT, 'Section Property Calculator.html'), 'utf8');
const SPC = (() => { const i0 = TXT.indexOf('<script>\n/* AISC Shapes Database v16.0'), i1 = TXT.indexOf('/* SPC-ENGINE-END */'), ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(TXT.slice(i0 + 8, i1) + '\n;globalThis.__SPC = SPC;', ctx); return ctx.__SPC; })();
const REF = {   // in, in², in³, in⁴, in⁶; x, y from the origin
  chan: { A: 8.5, cx: 1.2150735, cy: 0.12132353, Ix: 165.19259, Iy: 15.209683, Ixy: 13.41883, Zx: 34.552083, Zy: 8.721875, J: 0.739001, Cw: 214.099, sc: [-1.0807, 2.3441] },
  girder: { A: 63, cx: 3.1079636e-15, cy: -5.9404762, Ix: 26133.027, Iy: 873.5, Ixy: -3.2737399e-12, Zx: 1137.75, Zy: 160.5, J: 25.172, Cw: 291914, sc: [1.3051e-05, -16.614] },
  twocell: { A: 21, cx: 0.071428571, cy: 2.8164888e-15, Ix: 265, Iy: 347.45926, Ixy: 1.1397932e-13, Zx: 69, Zy: 71.378472, J: 435.949, Cw: 6.0457, sc: [0.17884, -9.1654e-05] }
};
let k = 0; const mk = (type, p, x = 0, y = 0, o = {}) => ({ id: 'p' + (++k), lbl: 'P' + k, type, p, x, y, rot: 0, mir: false, n: 1, hole: false, useTab: false, ...o });
const an = parts => SPC.analyze({ parts, settings: {} });
const pc = (a, b, tol, m) => assert.ok(Math.abs(a / b - 1) * 100 <= tol, `${m}: app ${a}, reference ${b} (tolerance ${tol} %)`);

test('FE reference: channel of three plates with unequal flanges (no symmetry): A, I, Ixy, Z exact; J, Cw, shear centre thin-wall', () => {
  const R = an([mk('plate', { b: 5, t: 0.5 }, 2.5, 5.25), mk('plate', { b: 0.375, t: 10 }, 0.1875, 0), mk('plate', { b: 3, t: 0.75 }, 1.5, -5.375)]), F = REF.chan;
  for (const q of ['A', 'cx', 'cy', 'Ix', 'Iy', 'Ixy', 'Zx', 'Zy']) pc(R[q], F[q], 0.002, q);
  pc(R.tors.J, F.J, 11, 'J (thin-wall, b/t = 4 flange: 10.6 % above)'); pc(R.tors.Cw, F.Cw, 5, 'Cw');
  assert.ok(Math.hypot(R.tors.sc[0] - F.sc[0], R.tors.sc[1] - F.sc[1]) < 0.05, 'shear centre within 0.05 in');
});
test('FE reference: plate girder with unequal flanges', () => {
  const R = an([mk('plate', { b: 12, t: 1 }, 0, 24.5), mk('plate', { b: 0.5, t: 48 }), mk('plate', { b: 18, t: 1.5 }, 0, -24.75)]), F = REF.girder;
  for (const q of ['A', 'cy', 'Ix', 'Iy', 'Zx', 'Zy']) pc(R[q], F[q], 0.002, q);
  pc(R.tors.J, F.J, 5, 'J'); pc(R.tors.Cw, F.Cw, 0.2, 'Cw'); assert.ok(Math.abs(R.tors.sc[1] - F.sc[1]) < 0.02, 'shear centre');
});
test('FE reference: two-cell box', () => {
  const R = an([mk('plate', { b: 12, t: 0.5 }, 0, 4.25), mk('plate', { b: 12, t: 0.5 }, 0, -4.25), mk('plate', { b: 0.375, t: 8 }, -5.8125, 0), mk('plate', { b: 0.375, t: 8 }, 0.5, 0), mk('plate', { b: 0.375, t: 8 }, 5.8125, 0)]), F = REF.twocell;
  for (const q of ['A', 'cx', 'Ix', 'Iy', 'Zx', 'Zy']) pc(R[q], F[q], 0.002, q);
  pc(R.tors.J, F.J, 3, 'J (Bredt, two cells)');
});
test('holes: two that overlap are named (area removed twice); one through two materials is an error; one through two parts of the same n is exact', () => {
  const two = an([mk('plate', { b: 10, t: 10 }), mk('round', { d: 2 }, 0, 0, { hole: true }), mk('round', { d: 2 }, 0, 0, { hole: true })]);
  assert.ok(two.ok && two.warnings.some(w => /overlap \(about 3\.14 in² removed twice\)/.test(w)), two.warnings.join('|'));
  const apart = an([mk('plate', { b: 10, t: 10 }), mk('round', { d: 2 }, -2, 0, { hole: true }), mk('round', { d: 2 }, 2, 0, { hole: true })]); assert.equal(apart.warnings.length, 0);
  const mix = an([mk('plate', { b: 10, t: 2 }), mk('plate', { b: 10, t: 2 }, 0, 2, { n: 0.125 }), mk('plate', { b: 1, t: 2 }, 0, 1.2, { hole: true })]);
  assert.ok(!mix.ok && /cuts through parts with different modulus ratios \(P\d+: n = 1, P\d+: n = 0\.125\)/.test(mix.errors[0]), mix.errors.join('|'));
  const same = an([mk('plate', { b: 10, t: 2 }), mk('plate', { b: 10, t: 2 }, 0, 2), mk('plate', { b: 1, t: 4 }, 0, 1, { hole: true })]);
  pc(same.A, 36, 1e-9, 'A'); pc(same.Ix, 9 * 64 / 12, 1e-9, 'Ix = (10 − 1)·4³/12'); assert.ok(same.warnings.some(w => /passes through P\d+ and P\d+\. The section properties are correct/.test(w)) && !same.warnings.some(w => /may not exist/.test(w)));
});
test('a polygon whose edges cross gives no results (before: a warning, with I_y = -39.1 in⁴)', () => {
  const R = an([mk('poly', { pts: [[0, 0], [4, 4], [4, 0], [0, 6]] })]); assert.ok(!R.ok && /edges cross each other/.test(R.errors[0]));
  assert.ok(an([mk('poly', { pts: [[0, 0], [8, 0], [8, 2], [3, 3], [2, 9], [0, 9]] })]).ok);
});
test('S shapes: C_w is flagged as high (14 to 23 % above the AISC value for all 28); W, C and MC are not', () => {
  const cw = (fam, n) => { const R = an([mk('shape', { fam, name: n })]); return { T: R.tors, q: R.tors.Cw / SPC.shapeRec(fam, n).Cw - 1 }; };
  for (const n of SPC.shapeNames('S')) { const c = cw('S', n); assert.ok(c.T.cwHigh && c.q > 0.13 && c.q < 0.24, n + ' ' + c.q); }
  for (const f of ['C', 'MC']) for (const n of SPC.shapeNames(f)) { const c = cw(f, n); assert.ok(!c.T.cwHigh && Math.abs(c.q) < 0.03, n + ' ' + c.q); }
  assert.ok(!cw('W', 'W14X90').T.cwHigh);
});
test('numParse: decimals and fractions; a slash is never dropped', () => {
  const f = loadShared('fraction-input.js').SharedFraction.parse;   // FRAC: numParse is the shared parser
  assert.ok(TXT.includes('function numParse(t) { return SharedFraction.parse(t); }'));
  for (const [t, v] of [['3/4', 0.75], ['1 3/4', 1.75], ['1-3/4', 1.75], ['-1/2', -0.5], ['3/4"', 0.75], ['1/8', 0.125], ['.75', 0.75], ['12.', 12], ['1e-3', 0.001], ['−2.5', -2.5], ['3/', null], ['1/0', null], ['1,5', null], ['5 5', null], ['', null], ['abc', null]]) assert.equal(f(t), v, t);
});
