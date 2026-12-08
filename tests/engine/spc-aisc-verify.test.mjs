// Section Property Calculator: verification against published tabulated properties (SPVER, 2026-12-08; pending item "Verification
// against published worked examples", engineer's request 2026-12-08). Test only: nothing in the tool is changed.
//
// Source of the published values: AISC Steel Construction Manual, 16th Ed. (2023), Part 1 dimensions-and-properties tables (Tables 1-1 W,
// 1-7 angles, 1-8 WT, 1-11 rectangular HSS, 1-14 pipe, 1-15 double angles), i.e. the AISC Shapes Database v16.0
// (https://www.aisc.org/publications/steel-construction-manual-resources/16th-ed-steel-construction-manual/aisc-shapes-database-v16.0/).
// The numbers are typed here from the published table (rounded as published), independently of the tool's own copy of the database, so a
// typo in the tool's copy or a change in its geometry model fails here. Worked textbook / AISC Design Examples (e.g. Design Examples E.12,
// built-up I-shape with unequal flanges) could not be fetched in this session (aisc.org not reachable); left for a later run.
//
// What is compared: the tool's engine (SPC.analyze, plate model, the default "Use AISC tabulated" off) against
//   (a) a closed-form hand calculation of the same model (must agree to 1e-9: proves the engine computes its model right), and
//   (b) the published value (agrees within the stated tolerance; each difference explained: the model neglects root fillets and toe
//       radii of rolled shapes, the published dimensions are rounded detailing values, the thin-wall torsion model).
// No difference found points to a wrong result. Pinned per shape, tool value (b) recorded in the comments.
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
const shape = (fam, name) => ({ id: 's', lbl: 'S1', type: 'shape', p: { fam, name }, x: 0, y: 0, rot: 0, mir: false, n: 1, hole: false, useTab: false });
const run = parts => { const R = SPC.analyze({ parts, settings: {} }); assert.ok(R.ok, 'analysis ok: ' + JSON.stringify(R.errors)); return R; };
const exact = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg}: tool ${a} vs hand ${b}`);
const rel = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) <= tol, `${msg}: tool ${a} vs published ${b} (${((a / b - 1) * 100).toFixed(2)} %, tolerance ${(tol * 100).toFixed(1)} %)`);

test('W36X135 (Manual Table 1-1): plate model = hand; vs published A 39.9, Ix 7800, Iy 225, Zx 509, J 7.00, Cw 68100', () => {
  const R = run([shape('W', 'W36X135')]);
  const d = 35.6, bf = 12.0, tf = 0.790, tw = 0.600, h = d - 2 * tf;
  // (a) three plates: A = 2 bf tf + (d - 2tf) tw = 18.96 + 20.412 = 39.372 in²; Ix = 2[bf tf³/12 + bf tf ((d - tf)/2)²] + tw h³/12 = 7713.29 in⁴
  exact(R.A, 2 * bf * tf + h * tw, 'A');
  exact(R.Ix, 2 * (bf * tf ** 3 / 12 + bf * tf * ((d - tf) / 2) ** 2) + tw * h ** 3 / 12, 'Ix');
  exact(R.Iy, 2 * tf * bf ** 3 / 12 + h * tw ** 3 / 12, 'Iy');
  exact(R.Zx, bf * tf * (d - tf) + tw * h * h / 4, 'Zx');   // 2 (bf tf)(d - tf)/2 + 2 (tw h/2)(h/4) = 503.60
  // (b) published: the model neglects the four root fillets (r = kdes - tf = 0.75 in: 4 (1 - π/4) r² = 0.483 in² -> 39.855 ≈ 39.9)
  rel(R.A, 39.9, 0.015, 'A');            // 39.372: -1.3 % (fillets)
  rel(R.A + 4 * (1 - Math.PI / 4) * 0.75 ** 2, 39.9, 0.002, 'A + fillets');   // 39.855: -0.1 % (rounded dimensions)
  rel(R.Ix, 7800, 0.015, 'Ix');          // 7713.3: -1.1 % (fillets)
  rel(R.Iy, 225, 0.015, 'Iy');           // 228.1: +1.4 % (bf 12.0 is the rounded detailing value; the table's Iy is from the exact bf)
  rel(R.Zx, 509, 0.015, 'Zx');           // 503.6: -1.1 % (fillets)
  rel(R.tors.J, 7.00, 0.10, 'J');        // 6.451: -7.9 % (thin-wall sum of b t³/3 without the fillet / web-flange junction terms of AISC Design Guide 9)
  rel(R.tors.Cw, 68100, 0.015, 'Cw');    // 68924: +1.2 % (Iy as above)
});

test('HSS10X6X1/2 (Manual Table 1-11): rounded corners modelled (outside radius 2 t_des); vs published A 13.5, Ix 171, Iy 76.8, Zx 43.0, Zy 30.1, J 176', () => {
  const R = run([shape('HSSR', 'HSS10X6X1/2')]);
  // (a) hand: t = 0.465 (design wall), outside corner radius ro = 2t = 0.93, inside ri = t = 0.465:
  //     A = [B H - (4 - π) ro²] - [(B - 2t)(H - 2t) - (4 - π) ri²]
  const t = 0.465, B = 6, H = 10, ro = 2 * t, ri = t;
  const Ah = (B * H - (4 - Math.PI) * ro * ro) - ((B - 2 * t) * (H - 2 * t) - (4 - Math.PI) * ri * ri);
  assert.ok(Math.abs(R.A - Ah) <= 0.003, `A: tool ${R.A} vs hand ${Ah} (corners as 24 chords each)`);   // 13.4568 vs 13.4594
  rel(R.A, 13.5, 0.005, 'A');            // 13.457: -0.3 % (published to 3 figures)
  rel(R.Ix, 171, 0.005, 'Ix');           // 171.29
  rel(R.Iy, 76.8, 0.005, 'Iy');          // 76.77
  rel(R.Zx, 43.0, 0.005, 'Zx');          // 42.99
  rel(R.Zy, 30.1, 0.005, 'Zy');          // 30.09
  rel(R.tors.J, 176, 0.005, 'J');        // 176.14 (Bredt 4 Am² t / p on the centre line, as the Manual)
});

test('Pipe6STD (Manual Table 1-14): annulus OD 6.625, t_des 0.261; vs published A 5.20, I 26.5, Z 10.6, J 52.9', () => {
  const R = run([shape('PIPE', 'Pipe6STD')]);
  const Do = 6.625, Di = Do - 2 * 0.261;
  exact(R.A, Math.PI / 4 * (Do ** 2 - Di ** 2), 'A');          // 5.2182
  exact(R.Ix, Math.PI / 64 * (Do ** 4 - Di ** 4), 'I');         // 26.462
  exact(R.Zx, (Do ** 3 - Di ** 3) / 6, 'Z');                    // 10.577
  rel(R.A, 5.20, 0.005, 'A'); rel(R.Ix, 26.5, 0.005, 'I'); rel(R.Zx, 10.6, 0.005, 'Z'); rel(R.tors.J, 52.9, 0.005, 'J');
});

test('L4X4X1/2 and 2L4X4X1/2 (3/8 in gap) (Manual Tables 1-7, 1-15): vs published A 3.75, x̄ 1.18, Ix 5.52; 2L A 7.50, Ix 11.0, Iy 25.1', () => {
  const R = run([shape('L', 'L4X4X1/2')]);
  // (a) two rectangles 4 x 1/2 and 1/2 x 3.5: A = 3.75; centroid from the heel (2·2 + 1.75·0.25)/3.75 = 1.1833; Ix about the centroid 5.5615
  exact(R.A, 3.75, 'A');
  const xb = (4 * 0.5 * 2 + 3.5 * 0.5 * 0.25) / 3.75;
  exact(R.Ix, 0.5 * 4 ** 3 / 12 + 2 * (2 - xb) ** 2 + 3.5 * 0.5 ** 3 / 12 + 1.75 * (0.25 - xb) ** 2, 'Ix (leg vertical)');
  rel(R.A, 3.75, 0.001, 'A');            // exact (the toe radii and root fillet nearly cancel in A)
  rel(xb, 1.18, 0.005, 'x̄');             // 1.1833
  rel(R.Ix, 5.52, 0.01, 'Ix');           // 5.5615: +0.75 % (toe radii and fillet neglected)
  const D = run(SPC.TEMPLATES.dblL.f({ shape: 'L4X4X1/2', gap: 0.375, orient: 'LLV' }).map((q, i) => Object.assign(q, { id: 'q' + i, lbl: 'L' + i })));
  exact(D.A, 7.5, '2L A'); exact(D.Ix, 2 * R.Ix, '2L Ix');
  exact(D.Iy, 2 * (R.Ix + 3.75 * (xb + 0.375 / 2) ** 2), '2L Iy (parallel axis to the gap centre)');
  rel(D.A, 7.50, 0.001, '2L A'); rel(D.Ix, 11.0, 0.012, '2L Ix');   // 11.123: +1.1 %
  rel(D.Iy, 25.1, 0.01, '2L Iy');        // 25.217: +0.5 %
});

test('WT18X67.5 (Manual Table 1-8): vs published A 19.9, ȳ 4.96, Ix 637, Iy 113, J 3.48; Cw: thin-wall 0 vs published 37.3 (explained)', () => {
  const R = run([shape('WT', 'WT18X67.5')]);
  const d = 17.8, bf = 12.0, tf = 0.790, tw = 0.600, hw = d - tf;
  exact(R.A, bf * tf + hw * tw, 'A');    // 19.686
  const ybar = (bf * tf * tf / 2 + hw * tw * (tf + hw / 2)) / R.A;   // from the flange's outer face (as the table's ȳ): 5.0091
  exact(R.ct, ybar, 'ȳ = c_top of the tool (stem down)');
  rel(R.A, 19.9, 0.015, 'A');            // -1.1 % (fillets)
  rel(ybar, 4.96, 0.012, 'ȳ');           // 5.009: +1.0 % (the two root fillets, near the flange, are neglected)
  // with the two fillets (r = kdes - tf = 0.75; each (1 - π/4) r² = 0.1207 in², centroid 0.2234 r below the flange) the hand ȳ is the table's:
  const af = 2 * (1 - Math.PI / 4) * 0.75 ** 2, yf = tf + 0.2234 * 0.75;
  rel((R.A * ybar + af * yf) / (R.A + af), 4.96, 0.001, 'ȳ with fillets');   // 4.960
  rel(R.Ix, 637, 0.005, 'Ix');           // 635.88
  rel(R.Iy, 113, 0.015, 'Iy');           // 114.07 (+0.9 %, bf rounded)
  rel(R.tors.J, 3.48, 0.10, 'J');        // 3.225: -7.3 % (thin-wall, no fillet terms)
  // Cw: the centre-line (thin-wall) model gives 0 for a tee (flange and stem meet at one point); the Manual tabulates the small thick-wall
  // value of AISC Design Guide 9. The tool states this on the Torsion tab ("Elements meeting at one point"). Not a wrong result.
  assert.ok(Math.abs(R.tors.Cw) < 1e-9, 'thin-wall Cw of a tee = 0');
});
