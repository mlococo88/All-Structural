// apps/ps-bridge PSMIX (2026-12-03, engineer: "I dont want one shape per span I could have 3ft wide deck beams mixed with 4ft wide deck
//   beams"): each girder type its own section (engine/bridge.js; before PS-8: one shape per span, sameShape + an input error).
//   1. A span of 4 ft exterior (AASHTO SIII-48) and 3 ft interior (SIII-36) deck beams: no input error and no warning (adjacent box
//      beams / deck slabs, engineer 2026-12-03; a spread box or an I-girder in the span: the warning of 4.6.2.2.1, beams of about the
//      same stiffness), each line's engine inputs with its own section, the typical section draws each line's own width.
//   2. Each line's live-load distribution factor uses its own section (lldf-fg b, I, J): the interior line G3 of the mixed span has
//      exactly the factors of G3 in the same bridge with every beam SIII-36 (its neighbours' sections do not enter), and the exterior
//      line takes the 48 in beam's b.
//   3. A shape set for one type stays that type's own (the other types of the span keep theirs); a project with one shape per span
//      computes as before (setOvr of another field leaves every shape and every cell input as it was).
//   4. Auto design: mixedOf names the sections; the What-if heavier / lighter section moves each type within its own family and width;
//      Refine keeps each type's own section.
// Hand check (2): b = 47.5 in (G1, SIII-48 at its 47.5 in nominal-less-joint width) and 35.5 in (G3, SIII-36); N_b = 5, L = 120 ft.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'rowpos', 'model', 'md-strands', 'rigid', 'lldf-shared', 'lldf-lever', 'lldf-fg', 'lldf-next', 'lldf-opt', 'ut', 'pl', 'ridotsw', 'applicability', 'reltension', 'holddown', 'pierblock', 'piercrack', 'phiw', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'handoffs', 'rating-along', 'autodesign'];
const W = loadShared('steps.js', 'lldf.js', 'deck.js', 'dxf.js', ...PBD, ...ENG.map(n => path.join(APP, `engine/${n}.js`)), ...['vizkit', 'strands', 'view3d', 'xsfig'].map(n => path.join(APP, `ui/${n}.js`)));
W.PSBSections.install();
const B = W.PSBBridge, D = W.PSBDesign, M = W.PSBModel, AD = W.PSBAutoDesign, J = v => JSON.parse(JSON.stringify(v));
const S36 = 'AASHTO SIII-36 (18in)', S48 = 'AASHTO SIII-48 (18in)';
const base = () => { const P = M.newProject(); P.base.girder = S36; P.xs.nb = 5; P.xs.bays = [3.5, 3, 3, 3.5]; P.xs.ohL = 2; P.xs.ohR = 2; P.types = B.newTypes(P); return P; };
const kExt = P => P.types.findIndex(t => /Exterior/.test(t.label)), kInt = P => P.types.findIndex(t => /Interior/.test(t.label));
const mixed = () => { const P = base(), k = kExt(P), e = B.effBase(P, k); e.girder = S48; B.setOvr(P, k, e); return P; };
const R = (P, g) => { const c = B.cells(P).find(q => q.g === g); return W.PSBHoldDown.compute(D.cellInputs(P, c.k, c.g)); };

test('PSMIX 1: 4 ft exterior and 3 ft interior deck beams in one span: valid, no warning (adjacent beams), each line its own section and width', () => {
  const P = mixed();
  assert.deepEqual(J(B.checks(P).errors), []); assert.equal(M.validate(P).errors.length, 0);
  assert.ok(!B.checks(P).warnings.some(x => /different girder sections/.test(x.msg)), 'adjacent deck beams / box beams: no 4.6.2.2.1 warning (engineer, 2026-12-03)');
  // a span that is not all adjacent box beams / deck slabs (here a MassDOT spread box, or an I-girder, outside): the 4.6.2.2.1 warning
  for (const g of ['MassDOT B36-27 spread', 'PCI BT-72']) {
    const Q = base(), k = kExt(Q), e = B.effBase(Q, k); e.girder = g; B.setOvr(Q, k, e);
    const w = B.checks(Q).warnings.find(x => /different girder sections/.test(x.msg)); assert.ok(w && /4\.6\.2\.2\.1/.test(w.msg), 'the 4.6.2.2.1 warning: ' + g);
  }
  assert.deepEqual(J(B.cells(P).map(c => [c.g, D.cellInputs(P, c.k, c.g).girder]).sort((a, b) => a[0] - b[0])), [[1, S48], [2, S36], [3, S36], [4, S36], [5, S48]]);
  const xs = W.PSBXsFig.model(P, 1); assert.deepEqual(J(xs.errors), []);
  assert.deepEqual(J(xs.girders.map(q => Math.round(Math.max(...q.poly.map(p => p[0])) - Math.min(...q.poly.map(p => p[0]))))), [48, 36, 36, 36, 48]);
  B.cells(P).forEach(c => { const r = R(P, c.g); assert.ok(!r.error && Array.isArray(r.checks) && r.checks.length > 10, `G${c.g} computes`); });
});

test('PSMIX 2: each line\'s distribution factor uses its own section; the interior line is independent of its neighbours\' sections', () => {
  const P = mixed(), Q = base();
  const a = R(P, 3), b = R(Q, 3);
  assert.equal(a.df.fg.b, 35.5); assert.equal(a.dfm, b.dfm); assert.equal(a.dfv, b.dfv); assert.deepEqual(J(a.df), J(b.df));
  const e = R(P, 1), e0 = R(Q, 1);
  assert.equal(e.df.fg.b, 47.5); assert.equal(e0.df.fg.b, 35.5); assert.ok(e.dfm !== e0.dfm, 'the exterior takes its own beam');
  assert.ok(Math.abs(e.dfm - 0.19602420056553346) < 1e-12 && Math.abs(a.dfm - 0.15419012522212638) < 1e-12, `${e.dfm} ${a.dfm}`);
});

test('PSMIX 3: a shape stays its type\'s own; one shape per span computes as before', () => {
  const P = base(), k = kExt(P), i = kInt(P), before = B.cells(P).map(c => JSON.stringify(D.cellInputs(P, c.k, c.g)));
  const e = B.effBase(P, k); e.mat.fc = e.mat.fc + 1; B.setOvr(P, k, e); e.mat.fc -= 1; B.setOvr(P, k, e);
  assert.deepEqual(B.cells(P).map(c => JSON.stringify(D.cellInputs(P, c.k, c.g))), before, 'unchanged');
  assert.ok(!B.checks(P).warnings.some(x => /different girder sections/.test(x.msg)));
  const f = B.effBase(P, k); f.girder = S48; B.setOvr(P, k, f);
  assert.equal(B.effBase(P, i).girder, S36, 'the interior keeps its section'); assert.equal(B.effBase(P, k).girder, S48);
  B.resetKey(P, k, 'girder'); assert.equal(B.effBase(P, k).girder, S36);
});

test('PSMIX 4: Auto design keeps each type\'s own section on a mixed span; What-if moves each type within its own family', () => {
  const P = mixed();
  assert.match(AD.mixedOf(P, [kInt(P), kExt(P)]), /Interior S1: AASHTO SIII-36.*Exterior S1: AASHTO SIII-48/);
  assert.equal(AD.mixedOf(base(), [0, 1]), '');
  const ch = AD.changed(P, Object.assign(AD.settings(P), { change: 'sec+' }));
  const gi = B.effBase(ch.Q, kInt(P)).girder, ge = B.effBase(ch.Q, kExt(P)).girder;
  assert.ok(/-36 /.test(gi) && /-48 /.test(ge) && gi !== S36 && ge !== S48, `${ch.txt}: ${gi} / ${ge}`);
  // a 40 ft span of straight-strand slabs (12 strands at 2 in): New design and Refine search each type on its own section; Apply keeps them
  const S = mixed(); S.spans.lengths = [40]; S.xs.skews = [0, 0]; S.base.rows = [{ n: 12, y: 2, dbnd: 0, nd: 0 }]; S.base.harp = Object.assign({}, S.base.harp, { n: 0 });
  for (const mode of ['new', 'refine']) {
    const Q = J(S); Q.autodesign = { mode, topN: 1 }; const Rr = AD.runSync(Q, Object.assign(AD.settings(Q), { fracs: [0.40] }));
    const sp = Rr.spans[0]; assert.match(sp.why, /each girder type keeps its own section/); assert.ok(Rr.runs > 10, mode + ' runs ' + Rr.runs);
    const best = sp.sections.flatMap(e => e.types).filter(q => q.res && q.res.best); assert.ok(best.length >= 1, mode);
    best.forEach(q => assert.equal(q.res.best.girder, B.effBase(S, q.k).girder, mode));
    if (mode === 'new') { assert.equal(best.length, 2, 'both types designed'); const A = AD.apply(Q, Rr); assert.ok(A.changed.length === 2, A.err);
      assert.equal(B.effBase(Q, kInt(Q)).girder, S36); assert.equal(B.effBase(Q, kExt(Q)).girder, S48); }
  }
});
