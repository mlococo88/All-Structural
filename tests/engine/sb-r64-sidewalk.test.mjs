// SB64 (2026-12-30, engineer; CLAUDE.md §4): the RIDOT 60/40 dead load rule (RIDOT Bridge Design Manual, April 2026, 3.3.1) where a sidewalk is over
// two or more girders: 60% of every edge load on that side (sidewalk slab, barrier, railing, curb, fence, the metal railing and pilasters of a
// standard railing) goes evenly to the girders under the sidewalk, 40% evenly to the remaining interior girders. Before: only the slab's; the other
// loads gave their 60% to the exterior girder alone.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { load } from './gfx-fixture.mjs';

const S = loadShared('steps.js', path.join(ROOT, 'apps/steel-bridge/engine/loads.js')).SBDLoads;
const close = (a, b, w, t = 1e-12) => { assert.equal(a.length, b.length, w); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < t, `${w} G${i + 1}: ${v} vs ${b[i]}`)); };
// 6 girders at 8 ft, overhangs 3 ft: girders at 3, 11, 19, 27, 35, 43 ft, deck 46 ft. Both sides: a 0.45 klf barrier 0.6 ft from the edge.
const ub = [3, 11, 19, 27, 35, 43], E2 = ['L', 'R'].map(s => ({ id: 'bar' + s, side: s, desc: s + ' barrier', cat: 'DC2', x: 0.6, plf: 0.45 }));
const dead = o => S.dead({ Nb: 6, OL: 3, ts: 8, fL: 1.2, fR: 1.2 }, { pos: ub.map(x => x - 3), Wdeck: 46 },
  { uwc: 0.150, uwcA: 0.150, method: 'ridot', swL: 0, swThkL: 8, swR: 0, swThkR: 8, edges: E2, medW: 0, fws: 0, ovl: [], extra: [], fenceL: 0, fenceR: 0, ped: 0, hh: 0, sip: 0, bf: 0, ...o });
const by = R => Object.fromEntries(R.per.map(L => [L.id, L])), step = (R, id) => R.steps.find(s => s.id === id);

test('hand check: a 12 ft x 8 in left sidewalk over G1 and G2: slab, barrier and fence 60% to G1 and G2, 40% to G3-G5', () => {
  const R = dead({ swL: 12, fenceL: 0.05, fenceXL: 0.6 }), L = by(R);
  // slab 12(8/12)(0.150) = 1.20 klf: 0.6(1.20)/2 = 0.36, 0.4(1.20)/3 = 0.16 (as before)
  close(L.swL.r, [0.36, 0.36, 0.16, 0.16, 0.16, 0], 'slab');
  // barrier 0.45 klf: 0.6(0.45)/2 = 0.135, 0.4(0.45)/3 = 0.06 (before: G1 0.27, G2-G5 0.4(0.45)/4 = 0.045)
  close(L.barL.r, [0.135, 0.135, 0.06, 0.06, 0.06, 0], 'left barrier');
  // fence 0.05 klf: 0.6(0.05)/2 = 0.015, 0.4(0.05)/3 = 0.006667
  close(L.fenceL.r, [0.015, 0.015, 0.02 / 3, 0.02 / 3, 0.02 / 3, 0], 'fence');
  // the right side has no sidewalk: 0.6(0.45) = 0.27 to G6, 0.4(0.45)/4 = 0.045 to G2-G5 (as before)
  close(L.barR.r, [0, 0.045, 0.045, 0.045, 0.045, 0.27], 'right barrier');
  // DC2: G1 0.36 + 0.135 + 0.015 = 0.510 (before 0.660); G2 0.510 + 0.045 = 0.555 (before 0.455); G3-G5 0.271667 (before 0.255); G6 0.27
  close(R.dc2, [0.51, 0.555, 0.815 / 3, 0.815 / 3, 0.815 / 3, 0.27], 'DC2');
  R.per.forEach(q => assert.ok(Math.abs(q.r.reduce((a, b) => a + b, 0) - q.plf) < 1e-12, q.id + ' adds up'));
  const s = step(R, 'dl.G2.barL'); assert.equal(s.eq, '\\frac{0.6P}{n_{carry}}'); assert.equal(s.ref, 'RIDOT BDM 3.3.1');
  assert.equal(s.note, 'The left sidewalk is over G1, G2: they share 60% of this load evenly and the remaining interior girders share 40%.');
  assert.equal(step(R, 'dl.G6.barR').note || '', '');
});

test('a sidewalk over one girder, no sidewalk, or no slab thickness: the fascia girder alone, as before; three girders under it: a third each', () => {
  const one = [0.27, 0.045, 0.045, 0.045, 0.045, 0];
  for (const o of [{ swL: 8 }, {}, { swL: 12, swThkL: 0 }]) close(by(dead(o)).barL.r, one, JSON.stringify(o));
  close(by(dead({ swL: 20 })).barL.r, [0.09, 0.09, 0.09, 0.09, 0.09, 0], 'three girders: 0.6(0.45)/3, 0.4(0.45)/2');
  const R = by(dead({ swL: 12, swR: 12 }));
  close(R.barR.r, [0, 0.06, 0.06, 0.06, 0.135, 0.135], 'right side, mirrored'); close(R.barL.r, [0.135, 0.135, 0.06, 0.06, 0.06, 0], 'left side with two sidewalks');
  // every girder under the sidewalk: they share the whole load
  const nr = S.dead({ Nb: 3, OL: 3, ts: 8, fL: 1.2, fR: 1.2 }, { pos: [0, 8, 16], Wdeck: 22 }, { uwc: 0.15, uwcA: 0.15, method: 'ridot', swL: 21, swThkL: 8, swR: 0, edges: [E2[0]], extra: [], ovl: [] });
  close(by(nr).barL.r, [0.15, 0.15, 0.15], 'all girders under the sidewalk');
});

test('a standard railing\'s metal railing and pilasters follow the edge load rule, with and without a sidewalk over two girders', () => {
  const edges = [{ id: 'brailL', side: 'L', desc: 'metal railing', cat: 'DC2', x: 0.6, plf: 0.1 }, { id: 'bpilL', side: 'L', desc: 'pilasters', cat: 'DC2', x: 0.6, plf: 0.02 }];
  const a = by(dead({ edges })), b = by(dead({ edges, swL: 12 }));
  close(a.brailL.r, [0.06, 0.01, 0.01, 0.01, 0.01, 0], 'no sidewalk: G1 0.6(0.1), G2-G5 0.4(0.1)/4 (before: G2-G6 0.4(0.1)/5 = 0.008)');
  close(b.brailL.r, [0.03, 0.03, 0.04 / 3, 0.04 / 3, 0.04 / 3, 0], 'sidewalk'); close(b.bpilL.r, [0.006, 0.006, 0.008 / 3, 0.008 / 3, 0.008 / 3, 0], 'pilasters');
});

test('the other methods, the median and added rows are unchanged by a sidewalk over two girders', () => {
  for (const method of ['aashto', 'massdot']) { const q = by(dead({ method, swL: 12 })), r = by(dead({ method })); assert.ok(!q.barL.car); if (method === 'aashto') close(q.barL.r, r.barL.r, method); }
  const u = by(dead({ swL: 12, medW: 4, medThk: 8, extra: [{ desc: 'Light', cat: 'DC2', x: 23, plf: 0.1, dist: 'auto' }] }));
  close(u.med.r, [0.04, 0.04, 0.12, 0.12, 0.04, 0.04], 'median 0.40 klf over no girder: the two beside it'); close(u.u0.r, [0.01, 0.01, 0.03, 0.03, 0.01, 0.01], 'added row');
});

test('the project path (fromModel, compute) and the Report: the rule stated, the shares worked; no note for the other methods', () => {
  const W = load(), P = W.SBDModel.defaultProject(); P.xs.dlMethod = 'ridot'; P.xs.sidewalks = { ...(P.xs.sidewalks || {}), L: { w: 20, t: 8 } };
  const N = W.SBDLoads.R64_NOTE; assert.match(N, /RIDOT Bridge Design Manual 3\.3\.1/); assert.match(N, /60% evenly to the girders under the sidewalk/); assert.doesNotMatch(N, /pending/i);
  const m = W.SBDLoads.fromModel(P), R = W.SBDLoads.compute(m.b, m.p), L = R.dead.per.find(q => q.id === 'barL'); assert.ok(L.car.length > 1); assert.equal(L.carSw, 'left');
  const secs = Q => JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(Q, 0, { want: { loads: true } }), {}).sections), a = secs(P);
  assert.ok(a.includes(JSON.stringify(N).slice(1, -1)), 'the note in the Report'); assert.ok(a.includes('they share 60% of this load evenly'), 'the shares worked in the Report');
  const Q = JSON.parse(JSON.stringify(P)); Q.xs.dlMethod = 'aashto'; assert.ok(!secs(Q).includes('RIDOT 60/40 (RIDOT'), 'AASHTO: no note');
});
