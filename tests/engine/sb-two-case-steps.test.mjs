// SB2CASE (2026-12-29, engineer: "The worked steps only show the governing case of the two cases, can we have both shown"): the Loads & LLDF tab's
// worked steps with the two live-load cases of a mountable sidewalk (RIDOT BDM 3.4.1.1.1; MassDOT, AASHTO LRFD 10th Ed. Art. 3.6.1.6). Display only:
// ui/loads.js caseSets / caseSteps. Made-up bridges.
//   1. hand check of the exterior girder (40 ft deck, 10 girders, 27 ft curb to curb): each case's own lever rule, e and g_M are in its own part;
//   2. every step of either case is shown, with that case's values; a topic is under "the same in both cases" only if its steps are alike; no step id
//      twice; every § link of the tab leads to a step (every girder and region; RIDOT, MassDOT, a fence on the sidewalk, 3 spans with piers);
//   3. a project without the two cases: every step in one list, as before.
// The links clicked, and the report's note: tests/smoke/steel-bridge-massdot-curb.mjs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared(...['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'], ...['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js',
  'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js',
  'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'ui/sub.js', 'report/data.js', 'report/builders.js'].map(E));
const M = W.SBDModel, U = W.SBDUiLoads, J = o => JSON.parse(JSON.stringify(o)), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);
const own = (P, o) => { P.ownerRules = { owner: o, eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } }; P.project.owner = o; return P; };
const walks = (P, w, fence) => { const s = () => ({ w, t: 8, fence: fence ? 0.05 : null, fenceX: fence || null }); P.xs.sidewalks = { L: s(), R: s(), ped: 75 }; return P; };
function simple(o, fence) {   // the hand-check bridge of sb-ridot-curb: 56 ft span, 10 girders at 35/9 ft, 2.5 ft overhangs, 1.5 ft barriers, 6.5 ft sidewalks
  const P = M.newProject(); P.spans = { lengths: [56], continuity: 'simple' }; Object.assign(P.xs, { nb: 10, bays: Array(9).fill(35 / 9), ohL: 2.5, ohR: 2.5, skews: [0, 0], dlMethod: o === 'RIDOT' ? 'ridot' : 'aashto' });
  const segs = [{ x0: 0, x1: 56, D: 24, tw: 0.5, topB: 14, topT: 0.875, botB: 16, botT: 1.25 }]; P.girders = [{ id: 'G1', label: 'Typical', position: 'interior', beff: 46.5, segments: segs, line: 1, lines: Array.from({ length: 10 }, (_, i) => i) }];
  P.framing.splices = []; return own(walks(P, 6.5, fence), o);
}
const spans3 = o => own(walks(M.defaultProject(), 6), o);
const run = P => { const R = U.calc(P, 0); assert.ok(!(R.errors && R.errors.length), JSON.stringify(R.errors)); return R; };
const live = (Q, lg, lr) => [...Q.steps, ...Q.regions[lr].steps, ...Q.regions[lr].members[lg].steps], body = s => { const { id, ...r } = s; return JSON.stringify(r); }, all = g => g.flatMap(t => t.steps);

test('SB2CASE: hand check, exterior girder G1: each case\'s lever rule, e, factors and pedestrian load in its own part', () => {
  const R = run(simple('RIDOT')), Q = U.caseSets(R, 0, 0), v = (g, id) => { const s = all(g).find(q => q.id === id); assert.ok(s, id); return s.value; }, S = 35 / 9;
  assert.equal(v(Q.c1, 'xs.case.NL1'), 3); assert.equal(v(Q.c2, 'xs.case.NL2'), 2); assert.equal(v(Q.c1, 'df.geo.NL'), 3); assert.equal(v(Q.c2, 'c2.df.geo.NL'), 2);
  near(v(Q.c1, 'df.s0.G1.lev1.g'), 1.2 * 0.5 * (2.5 + S - 3.5) / S, 1e-9, 'case 1 lever rule, one lane, 0.4457');   // wheel 2 ft from the barrier face: x = 3.5 ft
  near(v(Q.c2, 'c2.df.s0.G1.eM'), 0.77 - 1.0 / 9.1, 1e-9, 'case 2 e (d_e = 2.5 - 6.5, not less than -1.0 ft), 0.6601');
  near(v(Q.c2, 'dl.G1.PL'), 0.375 * (2.5 + S - 4.0) / S, 1e-9, 'case 2 w_PL, 75 psf on 5 ft at x = 4.0 ft'); assert.ok(!all(Q.c1).some(s => /ped|\.PL$/.test(s.id)), 'case 1: no pedestrian load');
  const h = U.output(R, { lg: 0, lr: 0 }, [], null), i = k => h.indexOf(`data-case="${k}"`); assert.ok(i('c1') > 0 && i('c2') > i('c1') && i('same') > i('c2') && i('fence') < 0);
  const at = id => h.indexOf(`id="st-${id}"`); assert.ok(at('df.s0.G1.lev1.g') > i('c1') && at('df.s0.G1.lev1.g') < i('c2')); assert.ok(at('c2.df.s0.G1.lev1.g') > i('c2') && at('c2.df.s0.G1.lev1.g') < i('same')); assert.ok(at('dl.G1.DC1') > i('same'));
});

test('SB2CASE: every step of both cases shown once with its case\'s values; every link leads to a step (each girder and region)', () => {
  let nL = 0; for (const [name, P] of [['RIDOT', simple('RIDOT')], ['MassDOT', simple('MassDOT')], ['RIDOT, fence on the sidewalk', simple('RIDOT', 5)], ['RIDOT, 3 spans', spans3('RIDOT')]]) {
    const R = run(P), C = R.cases; assert.ok(C, name); assert.equal(C.c1fence, /fence/.test(name)); const html = new Map(), out = (lg, lr) => { const k = `${lg}|${lr}`; if (!html.has(k)) html.set(k, U.output(R, { lg, lr }, [], null)); return html.get(k); };
    const ids = h => [...h.matchAll(/id="(st-[^"]+)"/g)].map(m => m[1]), sets = new Map(), idSet = (lg, lr) => { const k = `${lg}|${lr}`; if (!sets.has(k)) sets.set(k, new Set(ids(out(lg, lr)))); return sets.get(k); };
    R.regions.forEach((rg, lr) => { for (let lg = 0; lg < R.dead.N; lg++) { const Q = U.caseSets(R, lg, lr), w = `${name} G${lg + 1} ${rg.id}`, shown = new Map(all([...Q.c1, ...Q.c2, ...Q.same, ...(Q.fence || [])]).map(s => [s.id, s]));
      for (const [n, RR] of [[1, C.c1fence ? C.c1 : R], [2, C.c2]]) live(RR, lg, lr).forEach(s => { const q = shown.get(Q.at(n, s.id)); assert.ok(q, `${w} case ${n}: ${s.id}`); assert.equal(body(q), body(s), `${w} case ${n}: ${s.id}`); });
      const g = lg + 1; for (const n of [1, 2]) { const q = (n === 1 ? Q.c1 : Q.c2).find(t => t.key === 'gov'); assert.ok(q && q.steps.some(s => s.id === Q.at(n, `df.${rg.id}.G${g}.gM`)), `${w}: the factors used of case ${n}`); }
      assert.deepEqual(J(Q.c1.concat(Q.c2).filter(t => t.key === 'other').map(t => t.steps.map(s => s.id))), [], w);
      const L = ids(out(lg, lr)); assert.equal(new Set(L).size, L.length, `${w}: ids once`); [...R.dead.steps.filter(s => new RegExp(`^dl\\.G${g}\\.`).test(s.id)), ...R.steel.steps].forEach(s => assert.ok(idSet(lg, lr).has(`st-${s.id}`), `${w}: ${s.id}`));
      // links: to a step of the girder / region shown, or of the one the link selects (data-lg, data-lr)
      [...out(lg, lr).matchAll(/<a class="wk" href="#(st-[^"]+)"([^>]*)>/g)].forEach(m => { const a = /data-lg="(\d+)"/.exec(m[2]), b = /data-lr="(\d+)"/.exec(m[2]), s = idSet(a ? +a[1] : lg, b ? +b[1] : lr); nL++; assert.ok(s.has(m[1]), `${w}: link ${m[1]}`); }); } }); }
  console.log(`       ${nL} links`);
});

test('SB2CASE: without the two cases: one list with every step, no case headings', () => {
  for (const P of [spans3('AASHTO'), M.defaultProject()]) { const R = run(P); assert.ok(!R.cases); const h = U.output(R, { lg: 0, lr: 0 }, [], null); assert.ok(!/data-case=|ld-2case|ld-df-case/.test(h));
    const L = [...live(R, 0, 0), ...R.dead.steps.filter(s => !/^dl\.G\d+\./.test(s.id) || /^dl\.G1\./.test(s.id)), ...R.steel.steps]; L.forEach(s => assert.equal(h.split(`id="st-${s.id}"`).length, 2, s.id)); }
});
