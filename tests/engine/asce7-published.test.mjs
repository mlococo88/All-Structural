// ASCE 7-16 Load Generator: the solve() engine checked against published worked examples (overnight pending-log run, 2026-12-08;
// pending/ASCE7-16 Load Generator.md "Verification against published worked examples"). The engine (the tool's first script block:
// data tables, helpers and solve) and the DEF state are read from ASCE7-16 Load Generator.html and run in a vm; nothing is copied.
// The sources are cited and their numbers paraphrased; no text is copied. In this session the source pages could not be opened (the
// network allows search only), so each source's numbers are those its search-result summary gave; each is re-derived by hand below.
//
// 1. Velocity pressure: ASCE Northeast Texas Branch, "ASCE 7-16" presentation (2021), roof example:
//    https://branches.asce.org/northeasttexas/sites/branches.asce.org.northeasttexas/files/ASCE7-16_PPT_2021.pdf
//    Inputs: V = 130 mph, Kz = 1.04 (Table 26.10-1, Exposure C, z = 40 ft), Kzt = 1, Kd = 0.85 (Ke = 1). Published qz = 38.2 psf.
//    By hand: 0.00256 x 1.04 x 1 x 0.85 x 1.0 x 130^2 = 38.25 psf. The tool evaluates Kz by the Table 26.10-1 note formula,
//    Kz = 2.01 (40/900)^(2/9.5) = 1.0436 (the table rounds it to 1.04), so its qz = 38.38 psf: 0.3 % above the published value,
//    the rounding of the tabulated Kz. Explained; nothing to raise.
// 2. Flat roof snow and leeward roof-step drift: SkyCiv technical note, ASCE 7-10 snow example (https://skyciv.com/?p=16765):
//    pg = 30 psf -> pf = 21 psf (Ce = Ct = Is = 1.0); leeward drift with upwind fetch lu = 37 ft -> hd about 2.1 ft.
//    By hand: pf = 0.7 x 1.0 x 1.0 x 1.0 x 30 = 21.0 psf (Eq. 7.3-1); hd = 0.43 x 37^(1/3) x (30 + 10)^(1/4) - 1.5 = 2.103 ft
//    (Fig. 7.6-1); gamma = 0.13 x 30 + 14 = 17.9 pcf (Eq. 7.7-1); pd = hd gamma = 37.65 psf; w = 4 hd = 8.41 ft (no cap: hc = 8.83 ft).
//    Edition: the example is ASCE 7-10; Eq. 7.3-1, Eq. 7.7-1 and the Fig. 7.6-1 drift-height relation are the same in ASCE 7-16.
// 3. Seismic base shear coefficient: "Low Seismic" lateral-force example (Scribd document 513614213,
//    https://www.scribd.com/document/513614213/Low-Seismic): Site Class D, Fa = 1.6, Fv = 2.4, SDS = 0.233, SD1 = 0.133,
//    Cs = 0.078, governing (seismic weight 1,027 lb, V about 80 lb). The summary did not give Ss, S1 or R; they are back-figured:
//    Ss = 1.5 SDS / Fa = 0.219, S1 = 1.5 SD1 / Fv = 0.083, R / Ie = SDS / Cs = 3.0 (the tool's "steel systems not specifically
//    detailed", R = 3, Ie = 1.0, matches). By hand: Fa = 1.6 (Table 11.4-1, D, Ss <= 0.25); Fv = 2.4 (Table 11.4-2, D, S1 <= 0.1);
//    SDS = 2/3 x 1.6 x 0.219 = 0.2336; SD1 = 2/3 x 2.4 x 0.083 = 0.1328; Cs = 0.2336 / 3 = 0.0779 (Eq. 12.8-2), not over
//    Eq. 12.8-3 (0.1328 / (0.201 x 3) = 0.220 with Ta = 0.02 x 40^0.75 = 0.201 s, Table 12.8-2 all other systems) and not under 0.044 SDS Ie = 0.0103;
//    V = 0.0779 x 1,027 = 80.0 lb.
// Result (2026-12-08): all three match the published values to their rounding. Nothing to raise.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const SRC = fs.readFileSync(path.join(ROOT, 'ASCE7-16 Load Generator.html'), 'utf8');
const i = SRC.indexOf('<script>\nconst APP_VERSION'), j = SRC.indexOf('</script>', i);
const d0 = SRC.indexOf('const DEF={'), d1 = SRC.indexOf('let S=JSON.parse(JSON.stringify(DEF))');
assert.ok(i >= 0 && j > i && d0 > j && d1 > d0, 'engine and DEF blocks found');
const ctx = { console };
vm.runInNewContext(SRC.slice(i + 8, j) + '\nconst A7WNL=new Map();\n' + SRC.slice(d0, d1) + '\nthis.E={solve,DEF};', ctx);
const { solve, DEF } = ctx.E;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
const state = o => Object.assign(JSON.parse(JSON.stringify(DEF)), { jur: 'custom', hazSource: 'published example', pfMinIn: 0,
  siteElev: 0, topoType: 'None', roofType: 'Flat', Lx: 100, Ly: 100, hEave: 40, hn: 40, levels: [{ name: 'Roof', h: 40, w: 1000 }],
  risk: 'II', expCat: 'C', roofExp: 'partial', thermal: 'All structures except as indicated below', drifts: [] }, o);

test('published example 1 (ASCE NE Texas Branch 2021): qz at 40 ft, Exposure C, V = 130 mph = 38.2 psf (Kz = 1.04 tabulated)', () => {
  const R = solve(state({ Vin: 130, pgIn: 30, SsIn: 0.2, S1In: 0.08 }));
  assert.deepEqual([...R.err], []);
  const q = R.wind.qh;
  near(R.geom.h, 40, 0, 'h = eave height (flat roof)');
  near(q.kz, 1.04, 0.005, 'Kz (table 1.04)'); near(q.kz, 2.01 * Math.pow(40 / 900, 2 / 9.5), 1e-12, 'Kz by the Table 26.10-1 formula');
  near(q.kzt, 1, 0, 'Kzt'); near(R.wind.kdMWFRS, 0.85, 0, 'Kd'); near(R.wind.ke, 1, 0, 'Ke at sea level');
  near(q.q, 38.2, 0.2, 'qz (published 38.2 psf; tool uses the unrounded Kz)');
  near(q.q, 0.00256 * 1.0435807 * 0.85 * 130 * 130, 1e-4, 'qz = 0.00256 Kz Kzt Kd Ke V^2');
});

test('published example 2 (SkyCiv ASCE 7-10 snow): pg = 30 -> pf = 21 psf; leeward drift lu = 37 ft -> hd = 2.1 ft', () => {
  const R = solve(state({ Vin: 115, pgIn: 30, SsIn: 0.2, S1In: 0.08,
    drifts: [{ kind: 'lower', hRoofDiff: 10, luUpper: 37, luLower: 10 }] }));
  const sn = R.snow;
  near(sn.Ce, 1, 0, 'Ce'); near(sn.Ct, 1, 0, 'Ct'); near(sn.Is, 1, 0, 'Is');
  near(sn.pf, 21, 1e-9, 'pf (published 21 psf)');
  near(sn.gamma, 17.9, 1e-9, 'gamma = 0.13 pg + 14');
  const d = sn.drifts[0];
  assert.equal(d.gov, 'leeward'); assert.ok(d.required && !d.capped);
  near(d.hdLee, 2.1, 0.01, 'hd leeward (published about 2.1 ft)');
  near(d.hd, 0.43 * Math.cbrt(37) * Math.pow(40, 0.25) - 1.5, 1e-12, 'hd by Fig. 7.6-1');
  near(d.pd, 37.65, 0.01, 'pd = hd gamma'); near(d.w, 8.41, 0.01, 'w = 4 hd');
});

test('published example 3 (Low Seismic example): Site D, Fa 1.6, Fv 2.4, SDS 0.233, SD1 0.133, Cs 0.078, V = 80 lb for W = 1,027 lb', () => {
  const R = solve(state({ Vin: 115, pgIn: 30, SsIn: 0.219, S1In: 0.083, siteClass: 'D',
    sfrs: 'Steel systems not specifically detailed for seismic resistance', seisSysType: 'All other structural systems',
    seisW: 1.027, levels: [{ name: 'Roof', h: 40, w: 1.027 }] }));
  const sq = R.seis;
  near(sq.Fa, 1.6, 0, 'Fa'); near(sq.Fv, 2.4, 0, 'Fv');
  near(sq.SDS, 0.233, 0.001, 'SDS'); near(sq.SD1, 0.133, 0.001, 'SD1');
  near(sq.R, 3, 0, 'R'); near(sq.Ie, 1, 0, 'Ie');
  near(sq.Cs, 0.078, 0.0005, 'Cs (published 0.078)'); near(sq.Cs, sq.CsBase, 0, 'Eq. 12.8-2 governs');
  near(sq.Ct, 0.02, 0, 'Ct (all other systems)'); near(sq.x, 0.75, 0, 'x'); near(sq.Ta, 0.02 * Math.pow(40, 0.75), 1e-12, 'Ta');
  near(sq.Vbase * 1000, 80, 0.1, 'V (published about 80 lb)');
});
