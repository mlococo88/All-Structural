// apps/ps-bridge OGW (2026-11-30, engineer's decisions 2026-11-30): the owner geometry WARNINGS of this app, engine/ownergeo.js (window.PSBOwnerGeo:
// this project's geometry) on shared/owner-geometry.js (the rules). Warnings only; the frozen engine (pbd-*.js) and its owner rules table are not
// touched. Made-up bridges (the new project: 5 PCI BT-72 at 9 ft, 3 ft overhangs, 8 in deck, 2 in haunch, 1.5 ft barriers, 120 ft):
//   1. AASHTO none; RIDOT / CTDOT / MassDOT run; the project is not changed; the engine's rule table is unchanged;
//   2. beam kinds from the library (NEXT F / D, spread and adjacent boxes, deck units, bulb tees, I-beams; a CTDOT box by its spacing);
//   3. RIDOT 9.4.1.4 with a concrete fascia beam (d = h only, the 4 ft limit), 2.2.1.7 sidewalk and shoulder (N_L of 3.6.1.1.1); CTDOT deck,
//      haunch (bulb tee 2 in), butted units' skew; MassDOT 45° skew of adjacent boxes; the texts;
//   4. saved data: xs.dl.curbW, curbH, ctState optional; export / import keeps them; invalid values are input errors.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const PBDF = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'demands', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'ownergeo'].map(n => path.join(APP, `engine/${n}.js`));
const W = loadShared('steps.js', 'barrier.js', 'owner-geometry.js', ...PBDF, ...ENG);
const M = W.PSBModel, G = W.PSBOwnerGeo;
const prj = (o, f) => { const P = M.newProject(); P.base.owner = o; if (f) f(P); return P; };
const J = o => JSON.parse(JSON.stringify(o));
const ids = R => [...R.items.map(q => q.id)], item = (R, id) => R.items.find(q => q.id === id), step = (R, id) => R.steps.find(s => s.id === id);
const girder = (P, name) => { P.base.girder = name; (P.types || []).forEach(T => { if (T.ovr) delete T.ovr.girder; }); };

test('owners: AASHTO none; RIDOT / CTDOT / MassDOT run; the project and the engine\'s owner rules table unchanged', () => {
  const n0 = W.PBD.OWN_RULES.rules.length;
  assert.equal(G.check(prj('AASHTO')), null);
  ['RIDOT', 'CTDOT', 'MassDOT'].forEach(o => { const P = prj(o), t = JSON.stringify(P), R = G.check(P); assert.ok(R, o); assert.equal(R.owner, o); assert.equal(JSON.stringify(P), t, o); });
  assert.equal(W.PBD.OWN_RULES.rules.length, n0);
});

test('beam kinds from the library', () => {
  const k = (name, S) => G.kindOf({ girder: name }, S).kind;
  assert.equal(k('PCI BT-72', 9), 'ps-bt'); assert.equal(k('AASHTO Type I', 6), 'ps-i'); assert.equal(k('MassDOT NEBT 1200', 8), 'ps-bt');
  assert.equal(k('NEXT 36F', 8), 'ps-next-f'); assert.equal(k('MassDOT NEXT 32F', 8), 'ps-next-f'); assert.equal(k('MassDOT B36-24 spread', 8), 'ps-box-spread');
  assert.equal(k('MassDOT B36-24 adj.', 3), 'ps-box-adj'); assert.equal(k('MassDOT S36-12', 3), 'ps-slab-adj'); assert.equal(k('AASHTO SIII-36 (18in)', 3), 'ps-slab-adj');
  assert.equal(k('AASHTO BIII-48 (39in)', 4), 'ps-box-adj', '48 − 47.5 = 0.5 in gap: butted'); assert.equal(k('AASHTO BIII-48 (39in)', 8), 'ps-box-spread');
});

test('the geometry of the new project: fascia d = 72 in (beam depth only), deck 8 / 8 / 2 in, W = 42 ft, faces 1.5 ft, N_L = INT(39/12) = 3', () => {
  const g = G.geometry(prj('RIDOT'));
  assert.equal(g.side.L.fascia.d, 72); assert.equal(g.side.L.fascia.kind, 'ps-bt'); assert.equal(g.side.R.fascia.line, 4); assert.equal(g.side.L.S, 9);
  assert.deepEqual({ ...g.deck }, { cip: true, ts: 8, tTot: 8, haunch: 2 }); assert.deepEqual({ ...g.road, how: '' }, { Wd: 42, cL: 1.5, cR: 1.5, med: 0, NL: 3, roadway: 39, how: '' });
  assert.equal(g.depth.length, 2); assert.deepEqual([g.depth[0].L, g.depth[0].d, g.depth[0].dO, g.depth[0].dSlab, g.depth[0].cont], [120, 72, 82, 80, false]);
});

test('RIDOT: concrete fascia (the 4 ft limit, no o/d rule), sidewalk clear width, the derived shoulder; texts', () => {
  let R = G.check(prj('RIDOT'));   // o_lim = min(6, 4.5, 4) = 4 ≥ 3; shoulder (39 − 36)/2 = 1.5 < 4
  assert.equal(step(R, 'og.ridot.oh.L.lim').value, 4); assert.equal(step(R, 'og.ridot.oh06.L'), undefined); assert.deepEqual(ids(R), ['ridot.sh']);
  assert.equal(item(R, 'ridot.sh').text, 'Shoulder width (W_cc − N_L × 12 ft)/2 = (39.00 − 3 × 12)/2 = 1.50 ft is less than the RIDOT minimum 4 ft (5 ft preferred for a bicycle lane) (RIDOT BDM 2.2.1.7). Derived from 3 design lanes of 12 ft, which may differ from the actual striping.');
  R = G.check(prj('RIDOT', P => { P.xs.dl.swL = { w: 5.25, t: 8 }; P.xs.ohL = 4.5; }));   // 5.25 − 0.5 = 4.75 < 5; o = 4.5 > 4; W = 4.5 + 36 + 3 = 43.5, W_cc = 43.5 − 5.25 − 1.5 = 36.75
  assert.ok(ids(R).includes('ridot.sw.L')); assert.ok(ids(R).includes('ridot.oh.L')); assert.equal(step(R, 'og.ridot.wcc').value, 36.75);
  R = G.check(prj('RIDOT', P => { P.xs.dl.swL = { w: 5.25, t: 8 }; P.xs.dl.curbW = 3; })); assert.ok(!ids(R).includes('ridot.sw.L'), '5.25 − 0.25 = 5.0');
});

test('CTDOT: deck 8.5 in, bulb tee haunch 2 in, butted units 45°; MassDOT: adjacent boxes over 45°', () => {
  let R = G.check(prj('CTDOT')); assert.deepEqual(ids(R), ['ct.deck']);   // t = 8 < 8.5; haunch 2 = the bulb tee minimum
  R = G.check(prj('CTDOT', P => { P.base.th = 1.5; P.base.ts = 9; })); assert.deepEqual(ids(R), ['ct.haunch']); assert.match(item(R, 'ct.haunch').text, /minimum 2 in \(prestressed bulb tee\)/);
  const adj = P => { girder(P, 'MassDOT B36-24 adj.'); P.base.ts = 0; P.xs.nb = 8; P.xs.bays = [3, 3, 3, 3, 3, 3, 3]; P.xs.ohL = P.xs.ohR = 1.5; P.xs.skews = [47, 47]; P.xs.dl.barL.bw = 1.5; P.xs.dl.barR.bw = 1.5; };
  R = G.check(prj('CTDOT', adj)); assert.ok(ids(R).includes('ct.skew')); assert.ok(!ids(R).includes('ct.deck'), 'no cast-in-place deck');
  R = G.check(prj('MassDOT', adj)); assert.ok(ids(R).includes('md.skew45')); assert.equal(item(R, 'md.skew').level, 'advisory');
});

test('saved data: xs.dl.curbW, curbH, ctState optional; export / import keeps them; invalid values are input errors', () => {
  [M.newProject(), M.defaultProject()].forEach(P => { const q = P.xs.dl || {}; ['curbW', 'curbH', 'ctState'].forEach(k => assert.equal(k in q, false, k)); });
  const P = prj('CTDOT', Q => { Object.assign(Q.xs.dl, { curbW: 8, curbH: 7, ctState: 'no' }); }), back = M.importJSON(M.exportJSON(P)); assert.equal(back.ok, true);
  assert.deepEqual([back.project.xs.dl.curbW, back.project.xs.dl.curbH, back.project.xs.dl.ctState], [8, 7, 'no']); assert.deepEqual([...M.validate(P).errors].map(e => e.path), []);
  Object.assign(P.xs.dl, { curbW: -1, curbH: 0, ctState: 'x' }); assert.deepEqual([...M.validate(P).errors].map(e => e.path), ['xs.dl.curbW', 'xs.dl.curbH', 'xs.dl.ctState']);
});

test('OGF: the "shall" geometry rules are the Steel Bridge register\'s shall-check geometry rules; RIDOT overhang 7 ft is a shall exceedance', () => {
  const SO = loadShared(path.join(ROOT, 'apps/steel-bridge/engine/owners.js')).SBDOwners, SG = W.SharedOwnerGeometry;
  ['RIDOT', 'CTDOT', 'MassDOT'].forEach(o => { const geo = SG.rules(o).map(r => r.id), st = geo.filter(id => (SO.rule(o, id) || {}).kind === 'shall-check');
    assert.deepEqual(J(G.SHALL[o]), J(st), o); geo.forEach(id => assert.equal(G.shall(o, id), st.includes(id), `${o} ${id}`)); });
  assert.equal(G.shall('AASHTO', 'deck.oh'), false);
  const R = G.check(prj('RIDOT', P => { P.xs.ohL = 7; })), q = R.items.find(x => x.rule === 'deck.oh');   // o = 7 > min(d, S/2, 4 ft) = 4 ft
  assert.ok(q && q.level === 'warning'); assert.equal(G.shall(R.owner, q.rule), true);
  assert.ok(R.items.filter(x => x.rule !== 'deck.oh').every(x => !G.shall(R.owner, x.rule)));
});
