// LLDF-SAVG (2026-12-03; CLAUDE.md §4): shared/lldf.js has an opt-in flag p.spacingBasis = "avg" that evaluates every S-based
// approximate equation at S_avg = ΣS_i / (N_b − 1) (AASHTO LRFD 10th Ed. C4.6.2.2.1). LLDF-PG (engineer 2026-12-05): lldf.html no
// longer sets it, so every caller (lldf.html, the steel bridge app) uses each girder's own spacing: an interior girder the average of
// its two adjacent bays, an exterior girder its one adjacent bay. The flag stays in the shared file, tested here, unused.
// Geometry-based methods (lever rule, rigid section, d_e, W_e) are unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const W = loadShared('units.js', 'steps.js', 'lldf.js');
const SL = W.SharedLLDF;
const c = (a, b, w, tol = 5e-5) => assert.ok(Math.abs(a - b) < tol, `${w}: ${a} vs ${b}`);
const base = { type: 'k', beamShape: 'aashto-i', L: 120, spans: [120], region: 's0', ts: 8, depth: 54, skew: 0, skewV: null, OL: 4, OR: 4, rL: 1.5, rR: 1.5,
  spacings: [8, 10, 12, 8], Nb: 5, I: 260730, A: 789, eg: 35.5, n: 1, boxB: 48, boxI: 170000, boxJ: 300000, truckGaps: [4, 4, 4, 4] };
const bridge = (o, avg) => SL.computeBridge({ ...base, ...o, Nb: (o.spacings || base.spacings).length + 1, ...(avg ? { spacingBasis: 'avg' } : {}) });

test('LLDF-SAVG: memberSpacing with the flag = S_avg for every member; without it each member\'s own spacing (as before)', () => {
  const p = { ...base };
  assert.deepEqual([0, 1, 2, 3, 4].map(j => SL.memberSpacing(p, j)), [8, 9, 11, 10, 8]);
  assert.deepEqual([0, 1, 2, 3, 4].map(j => SL.memberSpacing({ ...p, spacingBasis: 'avg' }, j)), [9.5, 9.5, 9.5, 9.5, 9.5]);
  assert.equal(SL.avgSpacing(p), 9.5);
});

test('LLDF-SAVG: uniform spacing gives the same factors with and without the flag (every girder type, N_b, S, overhang, skew)', () => {
  let n = 0;
  for (const type of ['a', 'e', 'k', 'bc', 'd', 'f', 'g']) for (const nb of [3, 4, 6]) for (const S of [4, 8, 12, 17, 20]) for (const sk of [0, 35]) {
    const o = { type, beamShape: type === 'f' || type === 'g' ? 'box' : 'aashto-i', spacings: Array(nb - 1).fill(S), skew: sk, depth: 42, OL: 3, OR: 3.5 };
    const a = bridge(o, false), b = bridge(o, true);
    a.members.forEach((m, j) => { const q = b.members[j]; n++;
      for (const k of ['S', 'gM', 'gV', 'fatM', 'fatV']) assert.equal(q[k], m[k], `${type} Nb${nb} S${S} sk${sk} ${m.label} ${k}`); });
  }
  assert.ok(n > 500);
});

test('LLDF-SAVG check case: type k, N_b = 5, bays 8 / 10 / 12 / 8 ft (S_avg = 9.5 ft), L = 120 ft, t_s = 8 in, K_g = 1,255,067 in^4', () => {
  // K_g = n(I + A e_g^2) = 1(260,730 + 789 x 35.5^2) = 1,255,067.25 in^4; K_g / (12 L t_s^3) = 1,255,067.25 / 737,280 = 1.702294; ^0.1 = 1.054630
  // Interior moment, two or more lanes (Table 4.6.2.2.2b-1): g = 0.075 + (S/9.5)^0.6 (S/L)^0.2 (K_g/12Lt_s^3)^0.1
  //   S = S_avg = 9.5: 0.075 + 1.0 x (0.079167)^0.2 x 1.054630 = 0.075 + 0.602154 x 1.054630 = 0.71006 (B2, B3, B4)
  //   before, B3 at its own S = (10 + 12)/2 = 11: 0.075 + 1.091954 x 0.620065 x 1.054630 = 0.78908
  // Interior shear, two or more lanes (Table 4.6.2.2.3a-1): g = 0.2 + S/12 - (S/35)^2 = 0.2 + 0.791667 - 0.073673 = 0.91799 at 9.5 ft
  const a = bridge({}, false), b = bridge({}, true);
  c(a.Kg, 1255067.25, 'K_g', 1e-6);
  c(a.members[2].gM, 0.78908, 'B3 g_M before (S = 11)'); c(a.members[2].S, 11, 'B3 S before', 1e-12);
  [1, 2, 3].forEach(j => { c(b.members[j].S, 9.5, `B${j + 1} S`, 1e-12); c(b.members[j].gM, 0.71006, `B${j + 1} g_M`); c(b.members[j].gV, 0.91799, `B${j + 1} g_V`); });
  // exterior: the e-factor rides on the interior equation at S_avg; the lever rule (1 lane) and the rigid section govern here and do not change
  c(b.members[0].gM, a.members[0].gM, 'B1 g_M (lever rule governs)', 1e-12); c(b.members[4].gM, a.members[4].gM, 'B5 g_M (rigid governs)', 1e-12);
  c(b.members[0].emp.mom2, 0.71006, 'B1 interior baseline at S_avg'); assert.equal(b.members[0].bay, 8, 'B1 adjacent bay kept for display');
});

test('LLDF-SAVG: type (d) exterior web W_e = min(O + S/2, S) keeps the actual adjacent web spacing; the equations take S_avg', () => {
  const o = { type: 'd', depth: 60, OL: 3, OR: 3 };
  const a = bridge(o, false), b = bridge(o, true);
  assert.equal(b.members[0].We, a.members[0].We); assert.equal(b.members[0].We, 7);   // min(3 + 8/2, 8) = 7 ft, the 8-ft bay
  c(b.members[2].S, 9.5, 'W3 S', 1e-12);
});

test('LLDF-PG (engineer 2026-12-05): lldf.html no longer sets the flag, so each girder keeps its own spacing; the 25 % flag limit stays (the steel bridge app adapter does not set it either)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'lldf.html'), 'utf8');
  assert.ok(!/spacingBasis:"avg"/.test(html), 'lldf.html readInputs sets no spacingBasis');
  assert.match(html, /spacingFlagPct:spVarLim\(\)/);
  const steel = fs.readFileSync(path.join(ROOT, 'apps/steel-bridge/engine/lldf.js'), 'utf8');
  assert.ok(!/spacingBasis/.test(steel), 'the steel adapter keeps the per-member spacing');
});

test('LLDF-PG check case: type k, N_b = 5, bays 8 / 10 / 12 / 8 ft, L = 120 ft, t_s = 8 in, K_g = 1,255,067 in^4, per girder', () => {
  // S per girder: B1 8 (adjacent bay), B2 (8+10)/2 = 9, B3 (10+12)/2 = 11, B4 (12+8)/2 = 10, B5 8
  // Interior moment, 2+ lanes (Table 4.6.2.2.2b-1): 0.075 + (S/9.5)^0.6 (S/L)^0.2 (K_g/12Lt_s^3)^0.1, (K_g/12Lt_s^3)^0.1 = 1.702294^0.1 = 1.054638
  //   B2 S = 9: 0.075 + 0.968080 x 0.595679 x 1.054638 = 0.68317;  B3 S = 11: 0.075 + 1.091947 x 0.620072 x 1.054638 = 0.78908
  //   B4 S = 10: 0.075 + 1.031254 x 0.608364 x 1.054638 = 0.73666  (at S_avg = 9.5 all three were 0.71006)
  // Interior shear (Table 4.6.2.2.3a-1): 0.2 + S/12 - (S/35)^2 = 0.88388 / 1.01789 / 0.95170 (at S_avg 0.91799)
  // Exterior: B1 lever rule 0.8250 and B5 rigid section 0.8259 govern, unchanged; B1's e x g_int baseline 0.075 + 0.902028 x 0.581811 x 1.054638 = 0.62848 at S = 8 (0.71006 at S_avg)
  const r = SL.computeBridge({ ...base });
  assert.deepEqual([...r.members.map(m => m.S)], [8, 9, 11, 10, 8]);
  [[1, 0.68317, 0.88388], [2, 0.78908, 1.01789], [3, 0.73666, 0.95170]].forEach(([j, gm, gv]) => { c(r.members[j].gM, gm, `B${j + 1} g_M`); c(r.members[j].gV, gv, `B${j + 1} g_V`); });
  c(r.members[0].gM, 0.8250, 'B1 g_M'); c(r.members[4].gM, 0.8259, 'B5 g_M'); c(r.members[0].emp.mom2, 0.62848, 'B1 interior baseline at S = 8');
});
