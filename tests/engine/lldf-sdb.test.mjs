// PCINE-SDB (2026-12-10): PCI Northeast solid deck beams and box deck beams, live-load distribution per PCI Northeast "Northeast Deck
// Beam Guide Details" (PCINER-25-DB, 1st Ed., issued 12/15/2025) sheet DB 06: the equivalent strip E of AASHTO LRFD 10th Ed. Art. 4.6.2.3
// per beam: interior g = 12 S / E (S the larger of the two adjacent spacings), fascia g = 12 X / E (X = o - r + S_1 / 2, not less than 0),
// the same factor for moment and shear, g = max(one lane, two or more), fatigue = one lane / 1.2. shared/lldf.js type 'sdb' (stripE,
// sdbDF) and its worked steps (SharedLLDF.steps.sdb). Check case (fixlog/shared-lldf.md, fixlog/lldf.md PCINE-SDB): 7 SDB48-15 beams
// (47.5 in wide) with the 13.5 in minimum conventional closure joint (DB 02 / DB 09: 5'-1" = 61 in on centers), L = 37.5 ft
// (DB 03 preliminary span 2.5 D), deck edge at the fascia beams' outside faces (o = 47.5 / 24 ft), 18 in barriers (r = 1.5 ft).
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const ctx = loadShared('steps.js', 'lldf.js'), SL = ctx.SharedLLDF;
const near = (a, b, w, tol = 5e-5) => assert.ok(Math.abs(a - b) <= tol, `${w}: ${a} vs ${b}`);
const o = 47.5 / 24, S = 61 / 12;
const P = { type: 'sdb', L: 37.5, spans: [37.5], ts: 0, depth: 15, skew: 0, skewV: null, OL: o, OR: o, rL: 1.5, rR: 1.5, Nb: 7,
  spacings: Array(6).fill(S), truckGaps: [4, 4, 4, 4], boxB: 0, boxI: 0, boxJ: 0 };

test('PCINE-SDB check case: strip widths, interior and fascia factors (PCI DB 06)', () => {
  const R = SL.computeBridge(P), g = R.geo;
  near(g.Wdeck, 34.458333, 'W = 2(1.979167) + 6(5.083333)', 1e-6); assert.equal(g.NL, 2, 'N_L = INT(31.458 / 12)');
  const m = R.members, E = m[1].E;
  near(E.Es, 10 + 5 * Math.sqrt(37.5 * 30), 'E1 exact', 1e-9); near(E.Es, 177.7051, 'E1 = 10 + 5 sqrt(37.5 x 30)');
  near(E.EmA, 135.7637, '84 + 1.44 sqrt(37.5 x 34.458)'); near(E.EmB, 206.75, '12 W / N_L'); near(E.Em, 135.7637, 'E2 = min');
  // interior: S = 5.0833 ft; g1 = 61 / 177.7051 = 0.3433, g2 = 61 / 135.7637 = 0.4493
  for (let j = 1; j <= 5; j++) {
    assert.equal(m[j].method, 'PCI DB 06 strip'); near(m[j].S, S, 'S interior', 1e-12);
    near(m[j].r.g1, 0.343265, 'interior g1'); near(m[j].r.g2, 0.449310, 'interior g2');
    near(m[j].gM, 0.449310, 'interior g_M'); assert.equal(m[j].gV, m[j].gM, 'g_V = g_M (DB 06)'); near(m[j].fatM, 0.286054, 'fatigue = g1 / 1.2');
  }
  // fascia: X = 1.979167 - 1.5 + 2.541667 = 3.020833 ft; g1 = 36.25 / 177.7051 = 0.2040, g2 = 36.25 / 135.7637 = 0.2670
  for (const j of [0, 6]) {
    near(m[j].r.X, 3.020833, 'X fascia'); near(m[j].r.g1, 0.203990, 'fascia g1'); near(m[j].gM, 0.267009, 'fascia g_M');
    assert.equal(m[j].gV, m[j].gM); near(m[j].fatM, 0.169992, 'fascia fatigue');
  }
});

test('PCINE-SDB: mixed spacings take the larger adjacent spacing; X not less than 0; no skew factor', () => {
  const sp = [S, 54.5 / 12, S, S, 54.5 / 12, S];   // two 7 in UHPC joints (4'-6 1/2" on centers) among 13.5 in joints
  const R = SL.computeBridge(Object.assign({}, P, { spacings: sp, skew: 30 })), m = R.members;
  near(m[1].r.Smax, S, 'B2: max(5.0833, 4.5417)', 1e-12); near(m[2].r.Smax, S, 'B3: max(4.5417, 5.0833)', 1e-12);
  near(m[1].gM, 12 * S / m[1].E.Em, 'B2 g = 12 S_max / E2', 1e-12);
  assert.equal(R.skew.active, false, 'no skew factor for type sdb');
  const Rn = SL.computeBridge(Object.assign({}, P, { rL: 5, rR: 5 }));   // traffic face beyond the first joint's centerline
  assert.ok(Rn.members[0].r.X0 < 0); assert.equal(Rn.members[0].r.X, 0); assert.equal(Rn.members[0].gM, 0);
});

test('PCINE-SDB: worked steps (SharedLLDF.steps.other -> sdb) carry the engine values', () => {
  const R = SL.computeBridge(P), SS = SL.steps;
  for (const j of [0, 3]) {
    const w = ctx.SharedSteps.work(''), md = R.members[j]; SS.other(P, R.geo, R.skew, md, w);
    const by = Object.fromEntries(w.steps.map(s => [s.id, s]));
    for (const id of ['Es', 'Em', 'g1', 'g2', 'gM', 'gV', 'fatM']) assert.ok(by[id], `step ${id} (B${j + 1})`);
    assert.ok(j === 0 ? by.X && !by.S : by.S && !by.X, 'fascia: X; interior: S');
    near(by.gM.value, md.gM, 'gM step = engine', 0); near(by.Es.value, md.E.Es, 'Es step', 0);
    assert.match(by.gM.ref, /PCINER-25-DB/);
  }
});

test('PCINE-SDB: the other types are unchanged (type slab, k)', () => {
  const s = SL.computeBridge(Object.assign({}, P, { type: 'slab' }));
  near(s.members[3].gM, 12 / 135.7637, 'slab per-ft strip 12 / E2', 5e-6);
  assert.equal(s.members[3].method, 'strip');
});
