// Bridge Geometry: the alignment and profile engine checked against published worked examples (overnight pending-log run, 2026-12-08;
// pending/Bridge Geometry.md "Verification against published worked examples"). The engine functions are read from the tool's own
// source (Bridge Geometry.html: parseAngle, curveLength, buildAlignment, makeTangent, makeCurve, makeSpiral, buildProfile) and run in a
// vm; nothing is copied. The sources are cited and their numbers paraphrased; no text is copied.
//
// 1. Equal-tangent sag vertical curve: Wikibooks, "Fundamentals of Transportation/Vertical Curves", worked example (sag curve):
//    https://en.wikibooks.org/wiki/Fundamentals_of_Transportation/Vertical_Curves  (also published as LibreTexts Engineering 7.05)
//    Inputs: PVC at station 100+00, elevation 1000; G1 = -4 %, G2 = +2 %; L = 500 (5 stations; the example is in metres, the parabola
//    is the same in any consistent length unit, so the tool's feet are used as the example's metres).
//    Published / by hand: PVI 102+50, elevation 1000 - 0.04 x 250 = 990.00; PVT 105+00, elevation 990 + 0.02 x 250 = 995.00;
//    low point x = G1 L / (G1 - G2) = 0.04 x 500 / 0.06 = 333.33 past the PVC (station 103+33.33), elevation
//    1000 - 0.04 x 333.33 + 0.06 x 333.33^2 / (2 x 500) = 993.33 (the source gives 993.33).
//    Tool input: profile points (9750, 1010, 0), (10250, 990, 500), (10750, 1000, 0): the -4 % and +2 % tangents through the PVI.
// 2. Simple circular curve stationing: Stokes, "EIT Civil Review" (2nd ed.), chapter 6 transportation engineering sample problem
//    (GlobalSpec reference library: https://www.globalspec.com/reference/59478/203279/chapter-6-transportation-engineering), as
//    summarised by the search result (the page was not opened): PI at station 2+170.00 (km stationing), Δ = 41°10', T = 115.00 m;
//    published PC = 2+055.00 and PT ≈ 2+275.02. By hand: R = T / tan(Δ/2) = 115 / tan 20°35' = 306.223; L = R Δ = 306.223 x 0.718508
//    = 220.019; PC = 2170 - 115 = 2055.00; PT = PC + L = 2275.02; long chord C = 2 R sin(Δ/2) = 215.317; external E = R (sec(Δ/2) - 1) = 20.882.
//    Tool input: tan 500 from the POB at station 1555 (PC at 2055), then the curve entered by R = 306.223 and Δ "41°10'" (curve mode Δ:
//    curveLength = R Δ), then tan 500. Checked: the PT station, the bearing change Δ, the PI (intersection of the two tangents) at T
//    from the PC and from the PT, the chord C and the external distance E.
// Result (2026-12-08): both match the published values (to their rounding). Nothing to raise.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const SRC = fs.readFileSync(path.join(ROOT, 'Bridge Geometry.html'), 'utf8');
const grab = (start, end) => { const i = SRC.indexOf(start), j = SRC.indexOf(end, i + 1); assert.ok(i >= 0 && j > i, 'source block ' + start); return SRC.slice(i, j); };
const code = 'const DEG = Math.PI/180;\n' + grab('function parseAngle(str){', '// quadrant bearing') + '\n' +
  grab('function curveLength(e){', 'function elemsToText(){') + '\n' + grab('function buildAlignment(pob, elemText){', '/* ===== CROSS SECTION') +
  '\nthis.E = { parseAngle, curveLength, buildAlignment, buildProfile };';
const ctx = {}; vm.runInNewContext(code, ctx);
const { curveLength, buildAlignment, buildProfile } = ctx.E;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);

test('published example 1 (Wikibooks sag vertical curve): PVC 1000.00, PVI 990.00, PVT 995.00, low point 103+33.33 at 993.33', () => {
  const P = buildProfile('9750,1010,0\n10250,990,500\n10750,1000,0');
  near(P.pvis[1].gradeIn, -0.04, 1e-12, 'G1'); near(P.pvis[1].gradeOut, 0.02, 1e-12, 'G2');
  near(P.elevAt(10000), 1000, 1e-9, 'PVC 100+00');
  near(P.elevAt(10500), 995, 1e-9, 'PVT 105+00');
  near(P.pvis[1].sta - P.pvis[1].L / 2, 10000, 0, 'PVC station'); near(P.pvis[1].sta + P.pvis[1].L / 2, 10500, 0, 'PVT station');
  // the low point: search the curve at 0.01 station steps, then compare with the published location and elevation
  let sLo = 10000, zLo = Infinity; for (let s = 10000; s <= 10500; s += 0.01) { const z = P.elevAt(s); if (z < zLo) { zLo = z; sLo = s; } }
  near(sLo, 10333.33, 0.01, 'low point station'); near(zLo, 993.33, 0.005, 'low point elevation (published 993.33)');
  near(P.elevAt(10000 + 1000 / 3), 2980 / 3, 1e-9, 'low point elevation, exact 993.3333');
  // the vertical-curve offset at the PVI, A L / 800 with A in %: 6 x 500 / 800 = 3.75 (curve 993.75 vs the PVI 990.00)
  near(P.elevAt(10250) - 990, 3.75, 1e-9, 'offset at the PVI');
});

test('published example 2 (Stokes EIT review circular curve): PC 2055.00, PT 2275.02 (R from T = 115.00, Δ = 41°10\'); T, C, E by geometry', () => {
  const D = Math.PI / 180, dl = 41 + 10 / 60, R = 115 / Math.tan(dl / 2 * D);
  near(R, 306.223, 0.0005, 'R = T / tan(Δ/2)');
  const Lc = curveLength({ type: 'crv', R, curveMode: 'delta', deltaStr: "41°10'", L: 0 });
  near(Lc, 220.019, 0.0005, 'L = R Δ');
  const A = buildAlignment({ sta: 1555, x: 1000, y: 5000, brg: 30 }, `tan,500\ncrv,${R},${Lc}\ntan,500`);
  const [t1, c, t2] = A.elems;
  near(c.staStart, 2055, 1e-9, 'PC station'); near(c.staEnd, 2275.02, 0.005, 'PT station (published 2+275.02)');
  const pc = A.at(c.staStart), pt = A.at(c.staEnd);
  near((pt.brg - pc.brg) / D, dl, 1e-9, 'bearing change = Δ');
  // the PI: the intersection of the back tangent (through the PC) and the ahead tangent (through the PT)
  const u = [Math.sin(pc.brg), Math.cos(pc.brg)], v = [Math.sin(pt.brg), Math.cos(pt.brg)], dx = pt.x - pc.x, dy = pt.y - pc.y;
  const det = u[0] * -v[1] - u[1] * -v[0], s = (dx * -v[1] - dy * -v[0]) / det, PI = [pc.x + u[0] * s, pc.y + u[1] * s];
  near(s, 115, 1e-6, 'T from the PC to the PI'); near(Math.hypot(pt.x - PI[0], pt.y - PI[1]), 115, 1e-6, 'T from the PT to the PI');
  near(1555 + 500 + s, 2170, 1e-6, 'PI station 2+170.00 (PC + T)');
  near(Math.hypot(dx, dy), 215.317, 0.0005, 'long chord C = 2 R sin(Δ/2)');
  const mid = A.at((c.staStart + c.staEnd) / 2); near(Math.hypot(mid.x - PI[0], mid.y - PI[1]), 20.882, 0.0005, 'external E = R (sec(Δ/2) - 1)');
  near(t2.staStart, c.staEnd, 0, 'ahead tangent starts at the PT');
  assert.ok(t1.staEnd === c.staStart);
});
