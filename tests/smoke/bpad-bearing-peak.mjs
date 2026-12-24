#!/usr/bin/env node
// Base Plate & Anchor Designer: the peak bearing pressure of the rigid-plate solve is taken at the plate corner (BPSM, 2026-12-24).
// Hand checks, plate 18 x 18 in, no anchor in tension in case 1:
//   1. full contact (P = -60 kip, Mx = My = 80 kip-in): sigma_max = P/A + Mx/S + My/S = 60/324 + 80/972 + 80/972 = 0.34979 ksi (S = 18(18^2)/6 = 972 in^3).
//      The centre of the last cell of the 100 x 100 grid (the value before) is 0.99 of the way out: 0.18519 + 0.99(0.16461) = 0.34815 ksi.
//   2. partial contact (P = -60, Mx = 180, My = 480 kip-in): sigma_max = -Kc(a + 9b - 9c), the plane printed in the step.
//   3. P = -60, Mx = 400, My = 900 kip-in: the peak governs the bearing check, D/C = 3.4104 / 2.7625 = 1.2345 (1.2153 before).
//   node tests/smoke/bpad-bearing-peak.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar') && document.getElementById('tabBar').children.length > 0);
const run = cb => p.evaluate(cb => {
  const s = defaultState(); s.combos = [Object.assign({ name: 'C1', Vx: 0, Vy: 0, T: 0 }, cb)]; S = mergeState(s); refreshAll(); CC = computeAll();
  const c = CC.combos[0], na = c.na, bc = CC.bc || bearingCap(), pb = plateBending(c, CC), st = JSON.stringify(pb.steps || pb);
  return { smax: na.smax, pk: na.pk, plane: na.plane, Kc: na.Kc, C: na.C, T: na.sumT, phiFp: bc.phiFp, biax: pb.biax && pb.biax.smax, M: pb.biax && pb.biax.gov.M, tReqC: pb.tReqC, step: /at the plate corner/.test(st),
    dcr: allChecks().filter(q => /bearing/i.test(q.label) && !/bolt/i.test(q.label)).map(q => [q.label, q.dcr]) };
}, cb);
const r1 = await run({ P: -60, Mx: 80, My: 80 });
near(r1.T, 0, 1e-9, 'case 1: no anchor tension'); near(r1.C, 60, 1e-6, 'case 1: C = P');
near(r1.smax, 60 / 324 + 80 / 972 + 80 / 972, 1e-4, 'case 1: sigma_max = P/A + Mx/S + My/S');
ok(r1.pk[0] === 9 && r1.pk[1] === -9, 'case 1: +Mx and +My bear on the corner (9, -9): ' + r1.pk);
const r2 = await run({ P: -60, Vx: 8, Vy: 3, Mx: 180, My: 480 });
near(r2.smax, -r2.Kc * (r2.plane.a + 9 * r2.plane.b - 9 * r2.plane.c), 1e-12, 'case 2: sigma_max = -Kc(a + 9b - 9c)');
near(r2.smax, 1.4014, 5e-5, 'case 2: 1.4014 ksi (1.3851 at the last cell centre)');
near(r2.biax, r2.smax, 0, 'case 2: the plate bending step quotes the same peak'); ok(r2.step, 'case 2: the step works the peak at the plate corner');
near(r2.M, 19.215, 5e-4, 'case 2: strip moment unchanged 19.215 kip-in/in'); near(r2.tReqC, 1.5402, 5e-5, 'case 2: t = sqrt(4M/(0.9 x 36)) unchanged');
near(r2.phiFp, 0.65 * 0.85 * 4 * 1.25, 1e-9, 'case 2: phi f_p = 0.65(0.85)(4) sqrt(A2/A1) = 2.21 (30/24)');
const r3 = await run({ P: -60, Mx: 400, My: 900 });   // here the biaxial peak governs the bearing check: 3.4104 / 2.7625 = 1.2345 (before 3.3573 / 2.7625 = 1.2153)
near(r3.smax, -r3.Kc * (r3.plane.a + 9 * r3.plane.b - 9 * r3.plane.c), 1e-12, 'case 3: sigma_max = -Kc(a + 9b - 9c)');
const br = r3.dcr.find(d => d[0] === 'Concrete Bearing'); near(br && br[1], r3.smax / r3.phiFp, 1e-12, 'case 3: the bearing D/C is sigma_max / phi f_p'); near(br && br[1], 1.2345, 5e-5, 'case 3: 1.2345');
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close(); console.log(fails ? fails + ' failure(s)' : 'all passed'); process.exit(fails ? 1 : 0);
