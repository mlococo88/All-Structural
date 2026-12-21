// SHLL-D (engineer 2026-12-18): types f / g and NEXT F per stem in shared/lldf.js, one copy for every app (moved from PS Bridge, same results).
// Hand case of nextDF (AASHTO LRFD 10th Ed. Tables 4.6.2.2.2b-1 … 3b-1, type k on S = S_b / 2; MassDOT 3.5.4.3): S_b = 10 ft, L = 70 ft, t_s = 8 in,
// N_b = 4, stems 60 in apart, K_g of the beam 860,160 in⁴ (a stem 430,080 = 12 L t_s³, so the stiffness term is 1.0), no skew.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const L = loadShared('units.js', 'steps.js', 'lldf.js').SharedLLDF, near = (a, b, t = 5e-5) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);
const o = { Sb: 10, L: 70, ts: 8, Nb: 4, cIn: 30, KgB: 860160, th: 0, ext: false, de: 4.5, NL: 3, X: [0, 10, 20, 30], g: 0, one: false };

test('SHLL-D: NEXT F, interior beam = two interior stems at S = 5 ft', () => {
  const q = L.nextDF(o); near(q.nx.kgt, 1, 1e-12);
  near(q.nx.m1, 0.06 + Math.pow(5 / 14, 0.4) * Math.pow(5 / 70, 0.3)); near(q.nx.m1, 0.3601); near(q.nx.m2, 0.4763);
  near(q.nx.v1, 0.56); near(q.nx.v2, 0.5963); near(q.gM, 0.9527, 1e-4); near(q.gV, 1.1925, 1e-4);   // 2 × the stem's
});

test('SHLL-D: NEXT F, exterior beam: d_e,st = 4.5 − 2.5 = 2.0 ft; lever, e, rigid by hand; plus one interior stem', () => {
  const q = L.nextDF({ ...o, ext: true }), n = q.nx;
  near(n.deSt, 2, 1e-12); near(n.lever, 1.2 * 0.5 * (5 + 0) / 5, 1e-12);                 // wheels at 0 and 6 ft inside the stem: the second is past the hinge
  near(n.eM, 0.77 + 2 / 9.1); near(n.eV, 0.8, 1e-12); near(n.eMg, 0.9898 * 0.4763, 1e-4); near(n.eVg, 0.4770);
  near(n.xbar, 15, 1e-12); near(n.Xext, 17.5, 1e-12); near(n.sumX2, 2 * (17.5 ** 2 + 12.5 ** 2 + 7.5 ** 2 + 2.5 ** 2), 1e-9);   // 1050 ft²
  near(n.trials[0].r, 1.2 * (1 / 8 + 17.5 * 14.5 / 1050)); near(n.rigid1, 0.4400); near(n.trials[1].r, 2 / 8 + 17.5 * (14.5 + 2.5) / 1050); near(n.rigid, 0.5333);
  near(q.gM, Math.max(n.eMg, n.lever, n.rigid) + n.gMi, 1e-12); near(q.gM, 0.6 + 0.4763, 1e-4); assert.equal(n.govM, 'lever');
});

test('SHLL-D: NEXT F, one design lane: the stems\' one-lane factors', () => {
  near(L.nextDF({ ...o, NL: 1, one: true }).nx.one.gM, 2 * 0.3601, 1e-4); near(L.nextDF({ ...o, NL: 1, one: true, ext: true }).nx.one.gV, 0.6 + 0.56, 1e-12);
});

test('SHLL-D: boxE, boxSkew = the type f / g members of computeBridge', () => {
  const p = { type: 'g', L: 60, spans: [60], ts: 8, depth: 27, skew: 25, skewV: null, OL: 2, OR: 2, rL: 1, rR: 1, Nb: 8, spacings: Array(7).fill(4), boxB: 48, boxI: 85000, boxJ: 170000, truckGaps: [4, 4, 4, 4] };
  const R = L.computeBridge(p), m = R.members[0], e = L.boxE(1, 48), t = Math.tan(25 * Math.PI / 180), s = L.boxSkew(60, 27, t, t), x = L.boxDF(p);
  near(e.eM1, 1.125 + 1 / 30, 1e-12); near(e.eV2, 1 + Math.sqrt(3 / 40), 1e-12); near(s.scfV, 1 + 12 * 60 / (90 * 27) * Math.sqrt(t), 1e-12);
  near(m.gM, Math.max(e.eM1 * x.mom1, e.eM2 * x.mom2) * s.scfM, 1e-12); near(m.gV, Math.max(e.eV1 * x.shr1, e.capV * e.eV2 * x.shr2) * s.scfV, 1e-12);
});
