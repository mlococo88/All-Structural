// apps/ps-bridge MD353 (2026-12-05; engineer 2026-12-03: "switch this app to the by-class rule, MassDOT bridges only"; fixlog/ps-bridge.md MD353;
// CLAUDE.md §4): MassDOT Bridge Manual Part I 3.5.3.4 / 3.5.3.5, superimposed DC and the pedestrian load by beam class (Fig. 3.5.3-1), as
// lldf.html's 'md353' (fixlog/lldf.md LLMD I4): the pile cap to the exterior safety-curb, 1st interior roadway, sidewalk and median beams,
// P/N_b to the other interior beams (and to the exterior safety-curb beam under the pedestrian load). engine/bridge-dl.js byClass. Hand checks:
//   1. lldf.html's I4 case: 7 girders at 9 ft, overhangs 3.5 ft, 0.5 klf barriers 0.75 ft from each edge: G1 0.3199, G2 0.2609 (pile cap,
//      unchanged), G3–G5 2 × 0.5/7 = 0.1429 klf (before: G3 0.0714 + 0.0590 + 0.0714 = 0.2019 by the pile cap);
//   2. AASHTO and RIDOT unchanged; a row set to "MassDOT pile-cap" by hand keeps the pile cap; DW rows equally; added DC2 rows on "auto" by class;
//   3. the pedestrian load: the exterior safety-curb beam P/N_b, the sidewalk beams by the pile cap;
//   4. a new project of each owner: only the MassDOT method changes; a 5-girder MassDOT bridge's middle girder P/N_b.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1]))), M = W.PSBModel, DL = W.PSBBridgeDL;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
function bridge(method, f) {
  const P = M.newProject(); P.base.owner = method === 'massdot' ? 'MassDOT' : method === 'ridot' ? 'RIDOT' : 'AASHTO';
  Object.assign(P.xs, { nb: 7, bays: [9, 9, 9, 9, 9, 9], ohL: 3.5, ohR: 3.5 });
  P.xs.dl = { mode: 'distributed', method, barL: { bw: 1.5, w: 0.5 }, barR: { bw: 1.5, w: 0.5 }, swL: { w: 0, t: 0 }, swR: { w: 0, t: 0 }, fws: 0, extra: [] };
  if (f) f(P); return norm(P);
}
/* the pile cap by hand: P/N + max(0, P e c_i / Σc²); girders at 3.5 + 9 i ft, x̄ = 30.5 ft, Σc² = 2 × 9² (1 + 4 + 9) = 2268 ft² */
const ub = [0, 1, 2, 3, 4, 5, 6].map(i => 3.5 + 9 * i), xbar = 30.5, S2 = 2268;
const pile = (P, x) => ub.map(u => P / 7 + Math.max(0, P * (x - xbar) * (u - xbar) / S2));

test('MD353 1: lldf.html I4 case by hand: G1 0.3199, G2 0.2609 (pile cap), G3–G5 2 × 0.5/7 = 0.1429 klf (was 0.2019)', () => {
  const R = DL.distribute(bridge('massdot'));
  assert.deepEqual(J(R.cls), ['ext-curb', 'first-int', 'interior', 'interior', 'interior', 'first-int', 'ext-curb']);
  near(S2, R.S2, 1e-9); const pL = pile(0.5, 0.75), pR = pile(0.5, 61 - 0.75);
  const hand = ub.map((_, i) => (R.cls[i] === 'interior' ? 2 * 0.5 / 7 : pL[i] + pR[i]));
  R.dc2.forEach((v, i) => near(v, hand[i], 1e-12, 'G' + (i + 1)));
  near(R.dc2[0], 0.3199, 5e-5); near(R.dc2[1], 0.2609, 5e-5); near(R.dc2[2], 0.1429, 5e-5); near(R.dc2[3], 0.1429, 5e-5);
  near(pL[2] + pR[2], 0.2019, 5e-5, 'before: G3 by the pile cap');
  const st = R.steps.find(s => s.id === 'dl.G3.barL'); assert.equal(st.eq, '\\frac{P}{N_{b}}'); near(st.value, 0.5 / 7, 1e-12); assert.match(st.label, /3\.5\.3\.4 by beam class: interior beam/);
  const s1 = R.steps.find(s => s.id === 'dl.G1.barL'); assert.match(s1.eq, /max/); assert.match(s1.label, /exterior safety curb beam/);
  const sum = R.steps.find(s => s.id === 'dl.G3.DC2'); near(sum.value, R.dc2[2], 1e-12);
  // each line's engine input takes it
  const P = bridge('massdot'); W.PSBBridge.cells(P).forEach(c => near(W.PSBDesign.cellInputs(P, c.k, c.g).loads.wBar, R.dc2[c.g - 1], 1e-12, 'wBar G' + c.g));
});

test('MD353 2: AASHTO and RIDOT unchanged; a row set to pile-cap by hand keeps it; DW equally; an added DC2 row on auto by class', () => {
  for (const m of ['aashto', 'ridot']) { const R = DL.distribute(bridge(m)); assert.equal(R.md353, undefined, m); }
  const ex = [{ name: 'Light pole', cat: 'DC2', x: 2, plf: 0.08, dist: 'pilecap' }, { name: 'Sign', cat: 'DC2', x: 2, plf: 0.08, dist: 'auto' }, { name: 'Pipe', cat: 'DW', x: 2, plf: 0.05, dist: 'auto' }];
  const R = DL.distribute(bridge('massdot', P => { P.xs.dl.extra = ex; }));
  const row = id => R.per.find(L => L.id === id), pp = pile(0.08, 2);
  row('u0').r.forEach((v, i) => near(v, pp[i], 1e-12, 'pile-cap by hand G' + (i + 1)));
  row('u1').r.forEach((v, i) => near(v, R.cls[i] === 'interior' ? 0.08 / 7 : pp[i], 1e-12, 'auto by class G' + (i + 1)));
  row('u2').r.forEach(v => near(v, 0.05 / 7, 1e-12, 'DW equally'));
});

test('MD353 3: the pedestrian load: the exterior safety-curb beam P/N_b (3.5.3.5), the sidewalk beams by the pile cap', () => {
  const P = bridge('massdot', P => { P.xs.dl.swL = { w: 6, t: 8 }; P.xs.dl.ped = 75; });
  const R = DL.distribute(P), q = R.ped, L = q.per[0], cls = R.cls;
  assert.equal(cls[0], 'ext-sw'); assert.equal(cls[6], 'ext-curb');
  const pp = pile(L.plf, L.x);
  L.r.forEach((v, i) => near(v, cls[i] === 'interior' || cls[i] === 'ext-curb' ? L.plf / 7 : pp[i], 1e-12, 'PL G' + (i + 1)));
  q.pl.forEach((v, i) => near(v, L.r[i], 1e-12));
  // the sidewalk slab (DC2) on the exterior safety-curb beam: the pile cap (3.5.3.4)
  const sw = R.per.find(x => x.id === 'swL'), ps = pile(sw.plf, sw.x); near(sw.r[6], ps[6], 1e-12);
});

test('MD353 4: a new project of each owner: AASHTO / RIDOT / CTDOT as dead() alone; MassDOT (5 girders) G3 the interior beam P/N_b', () => {
  for (const o of ['AASHTO', 'RIDOT', 'CTDOT', 'MassDOT']) {
    const P = M.newProject(); P.base.owner = o; P.xs.dl = DL.defaults(P); const Q = norm(P), R = DL.distribute(Q);
    assert.ok(R, o);
    if (o !== 'MassDOT') { assert.equal(R.md353, undefined, o); continue; }
    assert.equal(Q.xs.dl.method, 'massdot'); assert.equal(R.md353, true);
    assert.deepEqual(J(R.cls), ['ext-curb', 'first-int', 'interior', 'first-int', 'ext-curb']);
    // G3 at x̄ (c = 0): the pile cap is P/N_b there too, so a 5-girder bridge with symmetric loads keeps G3's value; every line as dead() alone
    const rows = R.per.filter(L => L.md); assert.ok(rows.length >= 2);
    rows.forEach(L => near(L.r[2], L.plf / 5, 1e-12, L.id));
  }
});
