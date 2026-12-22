// NXLL (engineer 2026-12-22: "add the NEXT beam type to lldf", NEXT F only, as PS Bridge): the LLDF app's type 'next' (shared/lldf.js
// nextMember) gives each beam the two stems' factors of nextDF (SHLL-D, PS Bridge NX-1), with the page's own geometry.
// Hand case (the SHLL-D case, tests/engine/lldf-shll-d.test.mjs): 4 NEXT F beams at S_b = 10 ft, L = 70 ft, t_s = 8 in, stems 60 in apart,
// K_g of the beam = n (I + A e_g²) = 860,160 in⁴ (a stem 430,080 = 12 L t_s³: the stiffness term is 1.0), overhangs 6 ft, traffic faces
// 1.5 ft from the deck edges: d_e = 4.5 ft, roadway 39 ft, N_L = 3 (AASHTO LRFD 10th Ed. Art. 3.6.1.1.1).
//   interior stem (S = 5 ft, Tables 4.6.2.2.2b-1 / 4.6.2.2.3a-1, type k): g_M1 0.3601, g_M2 0.4763, g_V1 0.56, g_V2 0.5963;
//   interior beam: g_M = 2(0.4763) = 0.9527, g_V = 2(0.5963) = 1.1925; fatigue 2(0.3601)/1.2 = 0.6002, 2(0.56)/1.2 = 0.9333;
//   exterior beam: exterior stem d_e,st = 4.5 − 2.5 = 2.0 ft, lever 0.6 governs (e_M g_M2 0.4714, R 0.5333), + the interior stem:
//   g_M = 0.6 + 0.4763 = 1.0763, g_V = 0.6 + 0.5963 = 1.1963; fatigue (max(0.6, R_1 0.4400) + g_M1,st) / 1.2 = (0.6 + 0.3601)/1.2 = 0.8001.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const L = loadShared('units.js', 'steps.js', 'lldf.js').SharedLLDF, near = (a, b, t = 5e-5) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);
const P = (o = {}) => ({ type: 'next', L: 70, spans: [70], ts: 8, depth: 0, skew: 0, skewV: null, OL: 6, OR: 6, rL: 1.5, rR: 1.5, Nb: 4,
  spacings: [10, 10, 10], I: 860160, A: 0, eg: 0, n: 1, truckGaps: [4, 4, 4, 4], nextCC: 60, ...o });

test('NXLL: interior NEXT F beam = two interior stems (hand case)', () => {
  const R = L.computeBridge(P()), m = R.members[1];
  assert.equal(R.geo.NL, 3); near(R.Kg, 860160, 1e-9); assert.equal(m.method, 'NEXT F per stem (k): 2 interior stems');
  near(m.gM, 0.9527, 1e-4); near(m.gV, 1.1925, 1e-4); near(m.fatM, 2 * m.nx.m1 / 1.2, 1e-12); near(m.fatM, 0.6002, 1e-4); near(m.fatV, 2 * 0.56 / 1.2, 1e-12);
});

test('NXLL: exterior NEXT F beam = exterior stem (lever governs) + interior stem (hand case)', () => {
  const R = L.computeBridge(P()), m = R.members[0], n = m.nx;
  near(n.deSt, 2, 1e-12); near(n.lever, 0.6, 1e-12); assert.equal(n.govM, 'lever'); near(n.rigid1, 0.4400, 1e-4);
  near(m.gM, 0.6 + 0.4763, 1e-4); near(m.gV, 0.6 + 0.5963, 1e-4); near(m.fatM, (0.6 + n.m1) / 1.2, 1e-12); near(m.fatM, 0.8001, 1e-4);
  near(R.members[3].gM, m.gM, 1e-12);   // symmetric bridge: B4 = B1
});

test('NXLL: the same numbers as nextDF with the line\'s own S_b (PS Bridge parity)', () => {
  const p = P({ spacings: [9, 11, 10], OL: 5, OR: 7, skew: 35, skewV: 45 }), R = L.computeBridge(p);
  R.members.forEach((m, j) => {
    const ext = j === 0 || j === 3, Sb = L.memberSpacing(p, j), de = j === 0 ? R.geo.deL : R.geo.deR;
    const o = { Sb, L: 70, ts: 8, Nb: 4, cIn: 30, KgB: 860160, ext, de, NL: R.geo.NL, X: R.geo.pos, g: j === 0 ? 0 : 3, one: false };
    const qM = L.nextDF({ ...o, th: 35 }), qV = L.nextDF({ ...o, th: 45 });
    near(m.gM, qM.gM * qM.skM, 1e-12); near(m.gV, qV.gV * qV.skV, 1e-12); near(m.sk.scfM, qM.skM, 1e-12); near(m.sk.scfV, qV.skV, 1e-12);
  });
});

test('NXLL: skew 40°: r_M with the stem K_g and S (c1 = 0.25 (1)^0.25 (5/70)^0.5), c_V = 1 + 0.20 (1)^0.3 tan 40°', () => {
  const m = L.computeBridge(P({ skew: 40 })).members[1], t = Math.tan(40 * Math.PI / 180), c1 = 0.25 * Math.sqrt(5 / 70);
  near(m.sk.scfM, 1 - c1 * Math.pow(t, 1.5), 1e-12); near(m.sk.scfV, 1 + 0.2 * t, 1e-12); near(m.gM, 0.9527 * (1 - c1 * Math.pow(t, 1.5)), 1e-4);
});

test('NXLL: one design lane (roadway under 20 ft): the stems\' one-lane factors (NL1)', () => {
  const R = L.computeBridge(P({ Nb: 3, spacings: [6, 6], OL: 3, OR: 3, rL: 1.5, rR: 1.5 }));   // roadway 15 ft: N_L = 1
  assert.equal(R.geo.NL, 1); const m = R.members[1]; assert.equal(m.nl1, true); near(m.gM, 2 * m.nx.m1, 1e-12); near(m.gV, 2 * m.nx.v1, 1e-12);
});

test('NXLL: input errors: no deck, no K_g', () => {
  assert.throws(() => L.computeBridge(P({ ts: 0 })), /NEXT F: slab thickness/);
  assert.throws(() => L.computeBridge(P({ I: 0 })), /NEXT F: K_g/);
});
