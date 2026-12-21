// SHLL-A and SHLL-C (engineer 2026-12-18; CLAUDE.md §4), shared/lldf.js, hand cases (AASHTO LRFD 10th Ed.):
//   A. Table 4.6.2.2.2e-1: c_1 with the girder's OWN spacing S (was the bridge average), θ ≥ 30°, unequal bays;
//   C. one design lane (roadway under 20 ft, Art. 3.6.1.1.1): the one-lane factors only.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const W = loadShared('units.js', 'steps.js', 'lldf.js'), L = W.SharedLLDF, near = (a, b, t = 5e-5) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);
const base = { type: 'a', L: 120, spans: [120], ts: 8, depth: 54, skew: 45, skewV: null, OL: 3, OR: 3, rL: 1.5, rR: 1.5, spacings: [8, 12, 8, 8], I: 60000, A: 60, eg: 40, n: 8, truckGaps: [4, 4, 4, 4] };
const mk = o => { const p = { ...base, ...o }; p.Nb = p.spacings.length + 1; return p; };

test('SHLL-A: c_1 with each girder\'s own S: G1 8 ft, G2 10 ft, G3 10 ft, G4, G5 8 ft (S_avg 9 ft)', () => {
  const R = L.computeBridge(mk({})), k = Math.pow(1248000 / (12 * 120 * 512), 0.25);   // K_g = 8(60000 + 60·40²) = 1,248,000 in⁴
  near(R.Kg, 1248000, 1e-6); near(k, 1.1406);
  near(R.members[0].sk.scfM, 1 - 0.25 * k * Math.sqrt(8 / 120)); near(R.members[0].sk.scfM, 0.9264);
  near(R.members[1].sk.scfM, 1 - 0.25 * k * Math.sqrt(10 / 120)); near(R.members[1].sk.scfM, 0.9177);
  near(R.skew.scfM, 0.9219);   // S_avg = 9 ft: the value every girder took before
  const m = R.members[1]; near(m.gM, m.emp.mom2 * m.sk.scfM, 1e-12);
  R.members.forEach(q => near(q.sk.scfV, R.skew.scfV, 1e-15));   // r_V has no S: the same for every girder
});

test('SHLL-A: equal bays or θ < 30°: the bridge\'s own skew record, unchanged', () => {
  for (const o of [{ spacings: [9, 9, 9, 9] }, { skew: 29 }, { spacingBasis: 'avg' }]) { const R = L.computeBridge(mk(o)); R.members.forEach(m => assert.equal(m.sk, R.skew)); }
});

test('SHLL-C: 18 ft roadway (N_L = 1): interior the one-lane equations, exterior max(lever rule, rigid), one lane', () => {
  const R = L.computeBridge(mk({ skew: 0, spacings: [7, 7], OL: 3.5, OR: 3.5, rL: 1.5, rR: 1.5 }));
  assert.equal(R.geo.NL, 1);
  const Q = L.computeBridge(mk({ skew: 0, spacings: [5, 5, 5], OL: 3, OR: 3, rL: 1.5, rR: 1.5 }));   // 4 girders: the equations (no N_b = 3 rule)
  assert.equal(Q.geo.NL, 1); near(Q.geo.roadway, 18, 1e-9);
  const i = Q.members[1], e = Q.members[0];
  near(i.gM, i.emp.mom1, 1e-12); near(i.gV, 0.36 + 5 / 25, 1e-12); assert.ok(i.r.shr2 > i.gV);     // was 0.2 + 5/12 − (5/35)² = 0.5963
  near(i.r.shr2, 0.5963); near(e.gV, Math.max(e.lever1.df, e.rig.g), 1e-12); assert.equal(e.rig.trials.length, 1);
  near(L.computeBridge(mk({ skew: 0, spacings: [6, 6, 6], OL: 3, OR: 3 })).members[1].gV, 0.2 + 0.5 - Math.pow(6 / 35, 2), 1e-12);   // 21 ft: two lanes, as before
});

test('SHLL-C: every type: one lane loaded governs; the PCI Northeast deck beams (sdb) unchanged', () => {
  const o = { skew: 0, OL: 1.5, OR: 1.5, rL: 1.5, rR: 1.5, spacings: [4, 4, 4, 4], boxB: 48, boxI: 170000, boxJ: 300000 };
  for (const type of ['f', 'g', 'bc', 'd']) L.computeBridge(mk({ ...o, type })).members.forEach(m => { assert.ok(m.nl1); near(m.gM, m.type === 'ext' ? m.r.momExt1 : m.r.mom1, 1e-12); near(m.gV, m.type === 'ext' ? m.r.shrExt1 : m.r.shr1, 1e-12); });
  const s = L.computeBridge(mk({ ...o, type: 'slab' })).members[0]; near(s.gM, s.r.dS, 1e-15);
  const d = L.computeBridge(mk({ ...o, type: 'sdb' })).members[1]; assert.equal(d.nl1, undefined); near(d.gM, Math.max(d.r.g1, d.r.g2), 1e-15);
});

test('SHLL: the worked steps carry the girder\'s own c_1, r_M and the one-lane note', () => {
  const steps = (p, j) => { const g = L.geometry(p), K = p.n * (p.I + p.A * p.eg * p.eg), w = W.SharedSteps.work(''); L.steps.member(p, g, K, L.skewFactors(p, g, K), j, w); return Object.fromEntries(w.steps.map(s => [s.id, s])); };
  const a = steps(mk({}), 1); near(a.scfM.value, 0.9177); assert.match(a.c1.sub, /10\.000/); assert.match(a.gM2.sub, /0\.9177/);
  const c = steps(mk({ skew: 0, spacings: [5, 5, 5], OL: 3, OR: 3 }), 1); assert.equal(c.gV.eq, 'g_{V,1}'); assert.match(c.gV.note, /One design lane/);
});
