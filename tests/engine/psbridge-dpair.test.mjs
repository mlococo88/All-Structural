// apps/ps-bridge DPAIR (2026-12-10, §4; the engineer's rule of 2026-12-07 for the Steel Bridge app, fixlog/steel-bridge.md DPAIR, carried
// to this app; fixlog/ps-bridge.md DPAIR): with a MOUNTABLE sidewalk the live-load deflection has two lane cases, each against its own
// limit (engine/lldef.js): case 1 the roadway with the mountable sidewalk (no pedestrians) against the vehicular limit, case 2 curb to curb
// (pedestrians) against the limit as before; the larger D/C governs (a tie: case 1).
// The made-up bridge of the steel check case (tests/engine/sb-defl-pair.test.mjs; tests/engine/psbridge-ridotsw.test.mjs): 40 ft deck,
// 10 girders at 35/9 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft × 8 in sidewalks both sides (mountable), 75 psf, 56 ft simple span, the
// default girder. w_1 = 40 − 1.5 − 1.5 = 37 ft → N_L,1 = 3, m = 0.85; w_2 = 40 − 6.5 − 6.5 = 27 ft → N_L,2 = 2, m = 1.00;
// g_Δ,1 = 0.85(3)/10 = 0.255, g_Δ,2 = 1.00(2)/10 = 0.200. L/800 = 12(56)/800 = 0.840 in, L/1000 = 0.672 in.
//   1. RIDOT, interior G5, pedestrian load: per lane max((a), (b)) = 0.114120 in; before: 0.255(0.114120) = 0.029101 in vs L/1000: D/C 0.04330;
//      after: case 1 0.029101 / 0.840 = 0.03464, case 2 0.200(0.114120) = 0.022824 / 0.672 = 0.03396: case 1 governs, D/C 0.03464 (= 0.8 × before).
//   2. Case 2 governs (RIDOT, 56 ft deck, 14 girders at 4 ft, 2 ft overhangs, the same sidewalks; G7): w_1 = 53 → N_L,1 = 4 (m 0.65),
//      w_2 = 43 → N_L,2 = 3 (m 0.85); g_Δ,1 = 0.65(4)/14 = 0.185714, g_Δ,2 = 0.85(3)/14 = 0.182143; per lane 0.113234 in.
//      Before 0.185714(0.113234) = 0.021029 / 0.672 = 0.03129; after case 1 0.021029 / 0.840 = 0.02503, case 2 0.020625 / 0.672 = 0.03069: 0.03069 (case 2, L/1000).
//   3. Unchanged: RIDOT without a pedestrian load (both at L/800), AASHTO (both at the entry / L/800), MassDOT exterior (no MassDOT rule),
//      a sidewalk 14 in thick (not mountable: no pair), every other check and value.
//   4. MassDOT interior with sidewalks: case 1 at L/800, case 2 at L/1000 (before: L/1000); the preferred L/1000 warning tested on case 1.
//   5. The worked steps cb.dLL.p1.* / p2.* / gov = the engine values; the Camber tab's table.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f)));
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
function bridge(o = {}) {
  const M = W.PSBModel, P = M.newProject();
  P.base.owner = o.owner || 'RIDOT'; if (o.sidewalk) P.base.opt.sidewalk = true; if (o.den) P.base.opt.llDefDen = o.den;
  P.xs.nb = o.nb || 10; P.xs.bays = o.bays || Array(9).fill(35 / 9); P.xs.ohL = o.oh || 2.5; P.xs.ohR = o.oh || 2.5;
  P.xs.dl.barL = { bw: 1.5, w: 0.3 }; P.xs.dl.barR = { bw: 1.5, w: 0.3 };
  P.xs.dl.swL = { w: 6.5, t: o.t || 8 }; P.xs.dl.swR = { w: 6.5, t: o.t || 8 }; P.xs.dl.ped = o.ped == null ? 75 : o.ped; P.xs.dl.method = 'ridot';
  P.spans.lengths = [56]; W.PSBBridge.fill(P); P.design = { g: o.g || 5, s: 1 };
  const P2 = M.importJSON(M.exportJSON(P)); assert.ok(P2.ok); return P2.project;
}
const cell = (P, g) => { const c = W.PSBBridge.cells(P).find(z => z.g === g); const i = W.PSBDesign.cellInputs(P, c.k, g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const ck = R => R.checks.find(c => c.n === 'LL deflection');

test('DPAIR 1: RIDOT interior with a pedestrian load: case 1 at L/800 governs, D/C 0.03464 (before 0.04330 at L/1000)', () => {
  const { i, R } = cell(bridge(), 5), q = R.lldef, [p1, p2] = q.pair;
  assert.ok(!R.error, R.error);
  assert.deepEqual(J(i.lldef.dp), { w2: 27, NL2: 2, sides: ['L', 'R'] }); assert.equal(i.lldef.NL, 3); near(i.lldef.w, 37, 1e-9, 'w_1');
  near(q.per, 0.114120, 5e-7, 'per lane');
  near(p1.g, 0.255, 1e-12, 'g_1'); near(p2.g, 0.200, 1e-12, 'g_2'); assert.equal(p1.rq, 800); assert.equal(p2.rq, 1000);
  near(p1.d, 0.255 * q.per, 1e-12, 'Δ_1'); near(p2.d, 0.200 * q.per, 1e-12, 'Δ_2');
  near(p1.lim, 0.840, 1e-12, 'L/800'); near(p2.lim, 0.672, 1e-12, 'L/1000');
  near(p1.dc, 0.03464, 5e-6, 'D/C_1'); near(p2.dc, 0.03396, 5e-6, 'D/C_2');
  assert.equal(q.cs, 1); const c = ck(R); near(c.v, p1.d, 1e-12); near(c.lim, 0.840, 1e-12); near(c.r, p1.dc, 1e-12); assert.equal(c.pass, true);
  near(c.r, 0.8 * (0.255 * q.per / 0.672), 1e-12, '= 0.8 × before (before: g_1 at L/1000)');
  assert.equal(q.lim.src, 'RIDOT'); assert.equal(q.lim.veh, true); near(R.cam.llLim, 0.840, 1e-12); assert.equal(R.cam.llDen, 800);
  // the exterior line (RIDOT two live-load cases, inputs.ridotSW): the same pair (all girders deflect equally)
  const E = cell(bridge(), 1).R; assert.equal(E.lldef.cs, 1); near(E.lldef.pair[0].g, 0.255, 1e-12); near(E.lldef.pair[1].g, 0.2, 1e-12);
});

test('DPAIR 2: case 2 governs (14 girders at 4 ft): D/C 0.03069 at L/1000 (before 0.03129)', () => {
  const { R } = cell(bridge({ nb: 14, bays: Array(13).fill(4), oh: 2 }), 7), q = R.lldef, [p1, p2] = q.pair;
  assert.equal(p1.NL, 4); assert.equal(p2.NL, 3); near(p1.w, 53, 1e-9); near(p2.w, 43, 1e-9);
  near(p1.g, 0.65 * 4 / 14, 1e-12); near(p2.g, 0.85 * 3 / 14, 1e-12); near(q.per, 0.113234, 5e-7, 'per lane');
  near(p1.dc, 0.02503, 5e-6); near(p2.dc, 0.03069, 5e-6); assert.equal(q.cs, 2); assert.equal(q.src, 'curb');
  const c = ck(R); near(c.r, p2.dc, 1e-12); near(c.lim, 0.672, 1e-12); near(q.g, p2.g, 1e-12); near(R.cam.dLL, p2.d, 1e-12);
  near(p2.dc / p1.dc, 0.85 * 3 * 1000 / (0.65 * 4 * 800), 1e-9, 'D/C_2 / D/C_1 = 1.2260');
  near(0.65 * 4 / 14 * q.per / 0.672, 0.03129, 5e-6, 'before');
});

test('DPAIR 3: unchanged where both limits are the same or no mountable sidewalk', () => {
  for (const o of [{ ped: 0 }, { owner: 'AASHTO' }, { owner: 'CTDOT' }, { owner: 'AASHTO', den: 1200 }]) {
    const { R } = cell(bridge(o), 5), q = R.lldef, c = ck(R);
    assert.ok(q.pair, JSON.stringify(o)); assert.equal(q.cs, 1); assert.equal(q.pair[0].rq, q.pair[1].rq);
    near(c.r, 0.255 * q.per / (56 * 12 / (o.den || 800)), 1e-12, JSON.stringify(o));   // g_1 at the one limit (L/800 or the entry), as before
  }
  // MassDOT exterior: no MassDOT rule there (c.llDen absent): both at L/800, case 1
  { const { R } = cell(bridge({ owner: 'MassDOT', sidewalk: true }), 1); assert.equal(R.lldef.pair[0].rq, R.lldef.pair[1].rq); assert.equal(R.lldef.cs, 1); }
  // a sidewalk 14 in thick: not mountable, no pair, the one case (curb to curb is then the roadway)
  { const { i, R } = cell(bridge({ t: 14 }), 5); assert.equal(i.lldef.dp, undefined); assert.equal(R.lldef.pair, undefined); }
});

test('DPAIR 4: MassDOT interior with sidewalks: case 1 at L/800, case 2 at L/1000; the preferred L/1000 warning on case 1', () => {
  const { R } = cell(bridge({ owner: 'MassDOT', sidewalk: true }), 5), [p1, p2] = R.lldef.pair;
  assert.equal(p1.rq, 800); assert.equal(p2.rq, 1000); assert.equal(R.lldef.cs, 1); near(ck(R).r, p1.dc, 1e-12);
  assert.ok(!(R.warns || []).some(t => /3\.5\.6\.1/.test(t)), 'Δ_1 under L/1000: no warning');
  // the warning: the same check made with a deflection over L/1000 (the module's own rule, on a copy of the results scaled)
  const i = W.PSBDesign.cellInputs(bridge({ owner: 'MassDOT', sidewalk: true }), W.PSBBridge.cells(bridge({ owner: 'MassDOT', sidewalk: true })).find(z => z.g === 5).k, 5);
  const LD = W.PSBLLDef, lim1 = LD.limitOf(J(i), { llDen: 1000 }, true), lim2 = LD.limitOf(J(i), { llDen: 1000 });
  assert.equal(lim1.den, 800); assert.equal(lim1.src, 'MassDOT'); assert.equal(lim2.den, 1000);
  assert.match(LD.limitText(lim1), /case 1/);
});

test('DPAIR 5: the worked steps = the engine values; the Camber tab table', () => {
  for (const [o, g] of [[{}, 5], [{ nb: 14, bays: Array(13).fill(4), oh: 2 }, 7]]) {
    const { i, R } = cell(bridge(o), g), S = W.PSBWorkedEnd.camber(i, R), ids = S.steps.map(s => s.id);
    ['cb.dLL.p1.g', 'cb.dLL.p1.d', 'cb.dLL.p1.lim', 'cb.dLL.p1.dc', 'cb.dLL.p2.g', 'cb.dLL.p2.d', 'cb.dLL.p2.lim', 'cb.dLL.p2.dc', 'cb.dLL.gov'].forEach(id => assert.ok(ids.includes(id), id));
    S.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
    assert.ok(S.pairs.some(q => q.id === 'cb.dLL.gov'));
  }
});
