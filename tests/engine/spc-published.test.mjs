// Section Property Calculator against published worked examples of built-up sections (verification run 2026-12-08, SPVER2; tests only).
// Source: AISC, "Design Examples", V16.0 Companion to the AISC Steel Construction Manual, Vol. 1 (local licensed copy):
//   Example E.12, built-up I-shape with different flange sizes (pages E-70 to E-74), and Example F.14, plate girder (pages F-65 to F-67).
//   Numbers and citations only; nothing copied. The examples' section properties are hand calculations from the plate dimensions
//   (welds ignored), the same model as the tool's plate parts.
// What is compared: SPC.analyze / SPC.buckling (the engine block of the page, as in spc-aisc-verify.test.mjs) against
//   (a) a closed-form hand value of the same model (to 1e-9) and (b) the published, rounded value; each difference explained.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const FILE = path.join(ROOT, 'Section Property Calculator.html');
function loadSPC() {
  const t = fs.readFileSync(FILE, 'utf8');
  const i0 = t.indexOf('<script>\n/* AISC Shapes Database v16.0'), i1 = t.indexOf('/* SPC-ENGINE-END */');
  assert.ok(i0 > 0 && i1 > i0, 'engine block found (AISC Shapes Database v16.0 … SPC-ENGINE-END)');
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(t.slice(i0 + '<script>'.length, i1) + '\n;globalThis.__SPC = SPC;', ctx, { filename: FILE });
  return ctx.__SPC;
}
const SPC = loadSPC();
// a plate part b wide (x) and t thick (y), centroid at (x, y)
const pl = (id, b, t, x, y) => ({ id, lbl: id, type: 'plate', p: { b, t }, x, y, rot: 0, mir: false, n: 1, hole: false, useTab: false });
const run = parts => { const R = SPC.analyze({ parts, settings: {} }); assert.ok(R.ok, 'analysis ok: ' + JSON.stringify(R.errors)); return R; };
const exact = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg}: tool ${a} vs hand ${b}`);
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: tool ${a} vs published ${b} (tol ${tol})`);

// E.12: outside flange PL 3/4 x 5 (bottom), web PL 3/8 x 10-1/2, inside flange PL 3/4 x 8 (top); d = 12.0 in; y from the bottom
// of the outside flange (as in the example).
test('Example E.12 (built-up I, unequal flanges): A 13.7, ybar 6.91, Ix 334, Iy 39.9, J 2.01, Cw 802, yo 2.55, ro^2 33.8, H 0.808', () => {
  const tf = 0.75, tw = 0.375, h = 10.5, bo = 5, bi = 8;
  const R = run([pl('fo', bo, tf, 0, tf / 2), pl('w', tw, h, 0, tf + h / 2), pl('fi', bi, tf, 0, tf + h + tf / 2)]);
  // (a) hand, same model
  const Ao = bo * tf, Aw = h * tw, Ai = bi * tf, A = Ao + Aw + Ai;                                   // 3.75 + 3.9375 + 6.00 = 13.6875
  const yo_ = tf / 2, yw = tf + h / 2, yi = tf + h + tf / 2, yb = (Ao * yo_ + Aw * yw + Ai * yi) / A;   // 94.78125/13.6875 = 6.92466
  exact(R.A, A, 'A'); exact(R.cy, yb, 'ybar');
  const Ix = bo * tf ** 3 / 12 + Ao * (yb - yo_) ** 2 + tw * h ** 3 / 12 + Aw * (yw - yb) ** 2 + bi * tf ** 3 / 12 + Ai * (yi - yb) ** 2;   // 333.426
  const Iy = tf * bo ** 3 / 12 + h * tw ** 3 / 12 + tf * bi ** 3 / 12;                                // 39.8586
  exact(R.Ix, Ix, 'Ix'); exact(R.Iy, Iy, 'Iy');
  const ho = 2 * tf / 2 + h;                                                                          // 11.25 between flange centroids
  const Cw = tf * ho * ho / 12 * bi ** 3 * bo ** 3 / (bi ** 3 + bo ** 3);                             // 794.74 (the example's formula)
  exact(R.tors.Cw, Cw, 'Cw');
  // thin-wall J: the tool's web runs between the flange centre lines (ho = 11.25 in); the example takes the clear web 10.5 in
  exact(R.tors.J, (bo * tf ** 3 + ho * tw ** 3 + bi * tf ** 3) / 3, 'J (web over ho)');              // 2.02588
  const e = ho * bi ** 3 / (bi ** 3 + bo ** 3), ysc = e + tf / 2;                                      // 9.0424, 9.4174 from the bottom
  const B = SPC.buckling(R);
  assert.ok(B.sc, 'shear centre computed');
  near(B.xo, 0, 1e-9, 'xo = 0 (symmetric about y)');
  exact(B.yo, ysc - yb, 'yo');                                                                         // 2.4927
  exact(B.ro2, B.yo ** 2 + (Ix + Iy) / A, 'ro^2 (E4-9)');                                              // 33.486
  exact(B.H, 1 - B.yo ** 2 / B.ro2, 'H (E4-8)');                                                      // 0.8144
  // (b) published (rounded intermediate values carried through the example)
  near(R.A, 13.7, 0.05, 'A');                 // 13.6875
  near(R.cy, 6.91, 0.02, 'ybar');             // 6.925: the example rounds the inside-flange centroid to 11.6 in (11.625) and Aw to 3.94
  near(R.Ix, 334, 1.0, 'Ix');                 // 333.43 (rounded distances 4.72 / 0.910 / 6.54 in the example)
  near(R.Iy, 39.9, 0.05, 'Iy');               // 39.86
  near(R.ry, 1.71, 0.005, 'ry');              // 1.7065
  near(R.rx, 4.94, 0.005, 'rx');              // 4.9355
  near(R.tors.J, 2.01, 0.02, 'J');            // 2.026 (web 11.25 in long) vs 2.013 with the clear web 10.5 in: +0.7 %
  near((bo * tf ** 3 + h * tw ** 3 + bi * tf ** 3) / 3, 2.01, 0.005, 'J with the clear web (the example\'s length)');
  // Cw: the example rounds ho to 11.3 in: 794.74 (11.3/11.25)^2 = 801.8 -> 802
  near(R.tors.Cw, 802, 8, 'Cw');              // 794.7: -0.9 % (ho rounded in the example)
  near(R.tors.Cw * (11.3 / 11.25) ** 2, 802, 0.5, 'Cw with the example\'s rounded ho = 11.3 in');
  // shear centre: the example's e = 9.08, e + tf/2 = 9.46, yo = 9.46 - 6.91 = 2.55 in (ho 11.3 and ybar 6.91 rounded)
  near(ysc, 9.46, 0.05, 'shear centre from the bottom'); // 9.417 (-0.04: ho rounded up)
  near(B.yo, 2.55, 0.06, 'yo');               // 2.493: -0.06 in = the two roundings above (+0.04 in e, -0.015 in ybar)
  near(B.ro2, 33.8, 0.35, 'ro^2');            // 33.49 (published uses yo 2.55)
  near(B.H, 0.808, 0.007, 'H');               // 0.8144 (with yo = 2.55: 1 - 2.55^2/33.8 = 0.808): rounding, not a model difference
  near(1 - 2.55 ** 2 / (2.55 ** 2 + (334 + 39.9) / 13.7), 0.808, 0.001, 'H from the published rounded inputs');
});

// F.14: flanges PL 2 x 14, web PL 1/2 x 62, d = 66 in, A572 Gr. 50.
test('Example F.14 (plate girder): Ix 67,300, Sx 2,040, Zx 2,270, J 77.3, ho 64.0', () => {
  const bf = 14, tf = 2, tw = 0.5, h = 62, d = h + 2 * tf;
  const R = run([pl('fb', bf, tf, 0, tf / 2), pl('w', tw, h, 0, tf + h / 2), pl('ft', bf, tf, 0, tf + h + tf / 2)]);
  const Ix = tw * h ** 3 / 12 + 2 * (bf * tf ** 3 / 12 + bf * tf * ((h + tf) / 2) ** 2);   // 9,930.33 + 2(9.333 + 28,672) = 67,293
  exact(R.Ix, Ix, 'Ix'); exact(R.Sxt, Ix / (d / 2), 'Sx top'); exact(R.Sxb, Ix / (d / 2), 'Sx bottom');
  exact(R.Zx, 2 * (tw * h / 2) * (h / 4) + 2 * bf * tf * (h + tf) / 2, 'Zx');                // 480.5 + 1,792 = 2,272.5
  exact(R.tors.J, (2 * bf * tf ** 3 + (h + tf) * tw ** 3) / 3, 'J (web over ho)');            // 74.667 + 2.667 = 77.333
  const B = SPC.buckling(R);
  exact(B.h0, h + tf, 'ho = distance between the flange centroids');
  near(R.Ix, 67300, 10, 'Ix');                // 67,293
  near(R.Sxt, 2040, 1, 'Sx');                 // 2,039.2
  near(R.Zx, 2270, 3, 'Zx');                  // 2,272.5 (published rounds the web lever arm 15.5 in and the products)
  near(R.tors.J, 77.3, 0.05, 'J');            // 77.33 (the example's clear web 62 in gives 77.25; both round to 77.3)
  near(B.h0, 64.0, 1e-9, 'ho');
});
