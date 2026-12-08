#!/usr/bin/env node
// Base Plate & Anchor Designer against a published worked example (verification run 2026-12-08, BPVER; tests only).
// Source: AISC, "Design Examples", V16.0 Companion to the AISC Steel Construction Manual, Vol. 1 (local licensed copy),
//   Example J.6, base plate bearing on concrete (pages J-20 to J-23), LRFD. Numbers and citations only; nothing copied.
// Inputs: W12X96 column (d = 12.7 in, bf = 12.2 in), axial compression only, Pu = 1.2(115) + 1.6(345) = 690 kips;
//   plate 22 x 22 in, A572 Gr. 50 (Fy = 50 ksi), t = 1.75 in (the example's PL 1-3/4); concrete pedestal 24 x 24 in, f'c = 3 ksi.
//   The example neglects the grout (4 ksi, stronger than the pedestal): here the grout is off, so A1 = the plate, 484 in^2.
// Published: A2 = 576 in^2; phi_c Pp = 0.65(0.85)(3)(484) sqrt(576/484) = 875 kips (J8-2, below the 1.7 f'c A1 cap);
//   m = (N - 0.95d)/2 = 4.97 in; n = (B - 0.8bf)/2 = 6.12 in; n' = sqrt(d bf)/4 = 3.11 in;
//   X = 4 d bf/(d + bf)^2 (Pu/(phi Pp)) = 0.788 (LRFD; the example then uses the ASD 0.789); lambda = 1.22 -> 1;
//   l = max(m, n, lambda n') = 6.12 in; f_pu = Pu/(BN) = 1.43 ksi; t_min = l sqrt(2 f_pu/(0.9 Fy)) = 1.54 in.
// The tool: bearingCap() (ACI 318-19 22.8 / AISC J8 bearing, phi = 0.65) and plateBending() (AISC DG1 / Manual Part 14).
//   node tests/smoke/bpad-published.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForTimeout(1200);

const r = await p.evaluate(() => {
  const keep = JSON.stringify(S);
  try {
    S.col.custom = false; S.col.shapeType = 'W'; S.col.shape = 'W12X96';
    Object.assign(S.plate, { shape: 'rect', B: 22, N: 22, t: 1.75, grade: 'a572_50', exc_x: 0, exc_y: 0 });
    Object.assign(S.conc, { shape: 'rect', fc: 3, Bx: 24, By: 24, H: 36, plate_off_x: 0, plate_off_y: 0 });
    S.grout.present = false; S.standoff.type = 'none';
    S.combos = [{ name: '1.2D+1.6L', P: -690, Vx: 0, Vy: 0, Mx: 0, My: 0 }];
    validateInputs(); CC = computeAll();
    const blk = (VALIDATION.blockers || []).map(e => e.msg);
    const bc = CC.bc || bearingCap(), c = CC.combos[0], pb = plateBending(c, CC);
    const col = colDims();
    return { blk, col, A1: bc.A1, A2: bc.A2, phiFp: bc.phiFp, phiPp: bc.phiFp * 22 * 22, q: Math.max(c.resX.q || 0, c.resY.q || 0),
      m: pb.m, n: pb.n, nprime: pb.nprime, Xr: pb.Xr, lam: pb.lam, cant: pb.cant, tReq: pb.tReq, tReqC: pb.tReqC, tReqT: pb.tReqT, dcr: pb.dcr, Fy: pb.Fy };
  } finally { Object.assign(S, JSON.parse(keep)); validateInputs(); CC = computeAll(); }
});
console.log(JSON.stringify(r));
ok(r.blk.length === 0, 'inputs accepted' + (r.blk.length ? ': ' + r.blk.join(' | ') : ''));
ok(r.col.d === 12.7 && r.col.b === 12.2, `W12X96 d = 12.7, bf = 12.2 (${r.col.d}, ${r.col.b})`);
near(r.A1, 484, 1e-9, 'A1 = 22 x 22 = 484 in^2');
near(r.A2, 576, 1e-6, 'A2 = 24 x 24 = 576 in^2 (published 576)');
// phi_c Pp = 0.65(0.85)(3)(484)(1.09091) = 875.16 kips
near(r.phiPp, 0.65 * 0.85 * 3 * 484 * Math.sqrt(576 / 484), 1e-6, 'phi_c Pp hand (J8-2)');
near(r.phiPp, 875, 0.5, 'phi_c Pp vs published 875 kips');
near(r.q, 690 / 484, 1e-9, 'f_pu = Pu/(BN) = 1.4256 ksi');
near(r.q, 1.43, 0.005, 'f_pu vs published 1.43 ksi');
near(r.m, (22 - 0.95 * 12.7) / 2, 1e-9, 'm hand'); near(r.m, 4.97, 0.005, 'm vs published 4.97 in');
near(r.n, (22 - 0.8 * 12.2) / 2, 1e-9, 'n hand'); near(r.n, 6.12, 0.005, 'n vs published 6.12 in');
near(r.nprime, Math.sqrt(12.7 * 12.2) / 4, 1e-9, "n' hand"); near(r.nprime, 3.11, 0.005, "n' vs published 3.11 in");
// X (LRFD) = [4(12.7)(12.2)/(24.9)^2](690/875.16) = 0.99960(0.78842) = 0.7881; published LRFD 0.788 (ASD 0.789, used there)
near(r.Xr, 4 * 12.7 * 12.2 / Math.pow(24.9, 2) * 690 / r.phiPp, 1e-9, 'X hand'); near(r.Xr, 0.788, 0.0005, 'X vs published 0.788 (LRFD)');
ok(r.lam === 1, `lambda = min(1, 1.22) = 1 (${r.lam})`);
near(r.cant, 6.12, 0.005, 'l = max(m, n, lambda n\') = n = 6.12 in');
// t_min = 6.12 sqrt(2(1.4256)/(0.9(50))) = 1.5405 in; published 1.54 in
near(r.tReqC, ((22 - 0.8 * 12.2) / 2) * Math.sqrt(2 * (690 / 484) / (0.9 * 50)), 1e-9, 't_min hand (Manual Eq. 14-7a)');
near(r.tReq, 1.54, 0.005, 't_min vs published 1.54 in');
near(r.tReqT, 0, 1e-12, 'no anchor tension: no tension-side bending');
near(r.dcr, r.tReq / 1.75, 1e-12, 'plate DCR = t_min / 1.75 in');
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
