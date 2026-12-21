// SHLL-IJ (engineer 2026-12-21: "make the LLDF app match PS Bridge"; AASHTO LRFD 10th Ed. Art. 4.6.2.2.3a): types f / g with I or J outside the limits
// of Table 4.6.2.2.3a-1: the shear factor = the larger of the shear equation and the moment factor, both before skew, × the shear skew correction.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const near = (a, b, t = 5e-5) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`), PS = f => path.join(ROOT, 'apps/ps-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', 'lldf.js', PS('rigid.js'), PS('lldf-fg.js')), L = W.SharedLLDF;
const mk = (I, J, o) => ({ type: 'g', L: 20, spans: [20], ts: 0, depth: 12, skew: 0, skewV: null, OL: 2, OR: 2, rL: 1, rR: 1, Nb: 5, spacings: [4, 4, 4, 4], boxB: 48, boxI: I, boxJ: J, truckGaps: [4, 4, 4, 4], ...o });

test('SHLL-IJ: hand case, L 20 ft, b 48 in, I 7,000, J 7,000/3 in⁴, one lane: interior g_V 0.5805 → 0.6402 (the moment factor)', () => {
  const m = L.computeBridge(mk(7000, 7000 / 3)).members[1];
  near(m.bx.k, 1.8119); near(m.bx.mom1, 1.8119 * Math.sqrt(48 / 666) * Math.pow(3, 0.25), 1e-4); near(m.bx.mom1, 0.6402); near(m.bx.shr1, 0.5805);
  assert.ok(m.nl1 && m.ijOut.gov); near(m.gV, 0.6402); near(m.ijOut.gVeq, 0.5805); near(m.fatV, 0.5805 / 1.2);   // the fatigue shear factor: the shear equation
});

test('SHLL-IJ: I and J within the limits: no change and no record; the limits themselves are inside', () => {
  for (const [I, J] of [[40000, 25000], [610000, 610000], [200000, 300000]]) L.computeBridge(mk(I, J)).members.forEach(m => { assert.equal(m.ijOut, undefined); near(m.gV, m.type === 'ext' ? m.r.shrExt1 : m.r.shr1, 1e-15); });
  assert.ok(L.boxShear(39999, 30000, 0.5, 0.6).out && !L.boxShear(40000, 30000, 0.5, 0.6).out);
});

test('SHLL-IJ: the LLDF app\'s engine and PS Bridge give the same g_V (interior, exterior, skew 0 / 20°, one and three lanes)', () => {
  let n = 0;
  for (const [I, J] of [[7000, 2333], [9000, 4000], [32000, 80000], [85000, 170000]]) for (const sk of [0, 20]) for (const Nb of [5, 10]) for (const Ls of [20, 45]) {
    const p = mk(I, J, { L: Ls, spans: [Ls], skew: sk, Nb, spacings: Array(Nb - 1).fill(4) }), R = L.computeBridge(p);
    [0, 1].forEach(j => { const ext = j === 0, inp = { L: Ls, ts: 0, nGirders: Nb, loads: { pos: ext ? 'exterior' : 'interior', de: 1, skew: sk, skewLo: sk, NL: R.geo.NL, Jfg: J }, ...(R.geo.NL === 1 ? { nl1: { w: R.geo.roadway, NL: 1 } } : {}) };
      const df = W.PSBLldfFG.compute(inp, { w: 48, h: 12, I, A: 576, isDeck: true, box: { solid: true } }, {}, {}); near(R.members[j].gV, df.dfv, 1e-12); near(R.members[j].gM, df.dfm, 1e-12); n++; }); }
  assert.equal(n, 64);
});

test('SHLL-IJ: the worked step gives the rule, the substitution and what governs', () => {
  const p = mk(7000, 7000 / 3), R = L.computeBridge(p), w = W.SharedSteps.work(''); L.steps.other(p, R.geo, R.skew, R.members[1], w);
  const s = w.steps.find(q => q.id === 'gV'); assert.match(s.note, /outside the limits of Table 4\.6\.2\.2\.3a-1.*The moment factor governs/); assert.match(s.sub, /0\.5805.*0\.6402\(1\.0000\)/); near(s.value, 0.6402);
});
