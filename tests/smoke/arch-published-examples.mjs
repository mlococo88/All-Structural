#!/usr/bin/env node
// Stone Masonry Arch Load Rating: the frame model checked against published closed-form arch results (overnight run 2026-12-08,
// pending item "Verification against published worked examples"). The tool's own influence coefficients (ILC = thrust, ILM = moment at
// a section for a 1 kip vertical load at a node, the same ones the rating superposes) on a PARABOLIC arch, uniform ring, shear
// deformation off, 48 elements. The span and rise entered are the clear (intrados) values; L and f below are read from the axis nodes.
//
// Sources (classic elastic arch theory; cited, not copied):
//   [A] Two-hinged parabolic arch, I = I0 sec(theta), rib shortening neglected: H = 5 P a (L^3 - 2 L a^2 + a^3) / (8 f L^3).
//       IIT Kharagpur / NPTEL "Structural Analysis II", Module 5 (arches; the two-hinged arch by least work):
//       https://archive.nptel.ac.in/content/storage2/courses/105101085/Slides/Module-5/Lecture-2/5.2_11.html
//       Worked example with numbers (course notes, RCET Structural Analysis II, unit on arches): two-hinged parabolic arch, span 60 m,
//       rise 12 m, 8 kN at 15 m from the left hinge: https://rcet.org.in/uploads/academics/rohini_72379463620.pdf (inputs from the
//       search listing; the page could not be opened from this session). By [A]: H = 5(8)(15)(216000 - 27000 + 3375)/(8(12)(216000))
//       = 5.566 kN (hand value of this test).
//   [B] Hingeless (fixed) parabolic arch, I = I0 sec(theta): H = 15 P a^2 b^2 / (4 f L^3), b = L - a (same course, fixed arches).
//   [C] A parabolic arch under a load uniform per horizontal length is funicular: H = w L^2 / (8 f), no bending moment, for any
//       support condition (NPTEL Structural Analysis II, Lesson 32, three-hinged parabolic arch example; the same holds for the
//       two-hinged and fixed arch when rib shortening is neglected). With rib shortening, two-hinged arch, uniform section:
//       H = (w L^2 / 8 f) / (1 + (15/8) I / (A f^2)) (approximately; least work with the axial term).
// Differences expected and allowed: the tool's ring is UNIFORM along the arc (I constant), not I0 sec(theta) as [A] and [B] assume,
// and it includes rib shortening; tolerances below (1.5 % for [A], 2 % for [B]) cover that, and [C] (independent of I) is held to 0.2 %.
//   node tests/smoke/arch-published-examples.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const { b, p, errs } = await openPage(path.join(REPO, 'Stone Masonry Arch Load Rating.html'));
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (got, want, tol, what) => { const e = Math.abs(got / want - 1); assert.ok(e <= tol, `${what}: tool ${got.toFixed(5)} vs ${want.toFixed(5)} (${(100 * e).toFixed(2)} % > ${(100 * tol).toFixed(1)} %)`); return `${got.toFixed(4)} vs ${want.toFixed(4)} (${(100 * (got / want - 1)).toFixed(2)} %)`; };
try {
  await p.waitForFunction(() => window.__modelForTest && window.__modelForTest(), null, { timeout: 60000 });
  const run = async (support, dIn) => {
    const o = await p.evaluate(() => window.__snapshotForTest());
    Object.assign(o.fields, { shape: 'parabolic', span: '60', rise: '12', support, nelem: '48', shearDef: '0', dCrown: String(dIn), dSpring: String(dIn) });
    await p.evaluate(o => window.__restoreForTest(o), o); await p.waitForTimeout(500);
    return p.evaluate(() => { const M = __modelForTest(), N = M.g.nodes, nN = M.nN, c = (nN - 1) / 2;
      if (M.p.shape !== 'parabolic') return null;
      return { L: N[nN - 1].x - N[0].x, f: N[c].y - N[0].y, d: M.dn[c], sup: M.p.support,
        a: N.map(q => q.x - N[0].x), H: M.ILC[c].slice(), Mc: M.ILM[c].slice() }; });
  };
  // the tool's crown thrust for a unit load at horizontal distance a from the left springing (linear between nodes, as addConc places it)
  const at = (r, a) => { for (let j = 0; j < r.a.length - 1; j++) if (a >= r.a[j] && a <= r.a[j + 1]) { const t = (a - r.a[j]) / (r.a[j + 1] - r.a[j]); return r.H[j] * (1 - t) + r.H[j + 1] * t; } return NaN; };
  const uniform = r => { let H = 0, M = 0; const m = r.a.length; for (let j = 1; j < m - 1; j++) { const t = (r.a[j + 1] - r.a[j - 1]) / 2; H += t * r.H[j]; M += t * r.Mc[j]; } return { H, M }; };

  // [A] two-hinged, thin ring (6 in)
  const A = await run('pinned', 6); assert.ok(A, 'parabolic shape taken');
  const HA = a => 5 * a * (A.L ** 3 - 2 * A.L * a * a + a ** 3) / (8 * A.f * A.L ** 3);
  ok(`[A] two-hinged parabolic, axis L = ${A.L.toFixed(3)} ft, f = ${A.f.toFixed(3)} ft (L/f = ${(A.L / A.f).toFixed(3)}): H(L/4) ${near(at(A, A.L / 4), HA(A.L / 4), 0.015, 'H at L/4')}; H(L/2) ${near(at(A, A.L / 2), HA(A.L / 2), 0.015, 'H at L/2')}`);
  const pub = 5 * 8 * 15 * (60 ** 3 - 2 * 60 * 225 + 15 ** 3) / (8 * 12 * 60 ** 3);
  assert.equal(pub.toFixed(3), '5.566');
  ok(`[A] worked example (span 60, rise 12, P = 8 at 15 from the left hinge): H = ${pub.toFixed(3)} by the formula; the tool at a = L/4 on its L/f = ${(A.L / A.f).toFixed(3)} arch: ${(8 * at(A, A.L / 4)).toFixed(3)} (${(100 * (8 * at(A, A.L / 4) / pub - 1)).toFixed(2)} %; formula at the same L/f ${(8 * HA(A.L / 4)).toFixed(3)})`);
  near(8 * at(A, A.L / 4), pub, 0.015, 'worked example');
  // [C] funicular, thin ring: H = wL^2/8f and no crown moment
  const UA = uniform(A), Hw = A.L ** 2 / (8 * A.f);
  near(UA.H, Hw, 0.002, 'uniform load H (two-hinged, 6 in)');
  assert.ok(Math.abs(UA.M) < 0.02 * UA.H * A.d, `crown moment ${UA.M} small against H d = ${UA.H * A.d}`);
  ok(`[C] uniform load w = 1 per ft, two-hinged, 6 in ring: H ${near(UA.H, Hw, 0.002, 'H')}; crown moment ${UA.M.toFixed(4)} k-ft = ${(100 * UA.M / (UA.H * A.d)).toFixed(2)} % of H·d`);
  // [C] with rib shortening, 24 in ring
  const A2 = await run('pinned', 24), U2 = uniform(A2), nu = (15 / 8) * (A2.d * A2.d / 12) / (A2.f * A2.f), Hr = A2.L ** 2 / (8 * A2.f) / (1 + nu);
  ok(`[C] uniform load, two-hinged, 24 in ring, rib shortening (1 + ${nu.toFixed(5)}): H ${near(U2.H, Hr, 0.002, 'H with rib shortening')}`);
  // [B] fixed, thin ring
  const B = await run('fixed', 6), HB = a => 15 * a * a * (B.L - a) ** 2 / (4 * B.f * B.L ** 3);
  ok(`[B] fixed parabolic: H(L/4) ${near(at(B, B.L / 4), HB(B.L / 4), 0.02, 'fixed H at L/4')}; H(L/2) ${near(at(B, B.L / 2), HB(B.L / 2), 0.02, 'fixed H at L/2')}`);
  const UB = uniform(B);
  near(UB.H, B.L ** 2 / (8 * B.f), 0.002, 'uniform load H (fixed)');
  assert.ok(Math.abs(UB.M) < 0.03 * UB.H * B.d, `fixed crown moment ${UB.M}`);
  ok(`[C] uniform load, fixed, 6 in ring: H ${near(UB.H, B.L ** 2 / (8 * B.f), 0.002, 'H')}; crown moment ${UB.M.toFixed(4)} k-ft = ${(100 * UB.M / (UB.H * B.d)).toFixed(2)} % of H·d`);
  assert.deepEqual(errs, [], 'console errors'); ok('0 console errors');
} finally { await b.close(); }
console.log(`\n${n} checks passed`);
