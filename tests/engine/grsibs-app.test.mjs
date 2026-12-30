// GRS-IBS Abutment Design (apps/grs-ibs): what the screens are fed by, without a browser.
//   1. the pull: the real payloads of the Steel Bridge app and the PS Bridge app (their own senders), one simple span, give this app's
//      inputs: DC = Σ(DC1 + DC2), DCs = ΣDC1, DW = ΣDW of the larger abutment; the geometry; a bridge with piers is refused;
//   2. the Report: no unresolved or repeated reference, no NaN / undefined, for the starting project and for two different abutments;
//   3. the drawings: a valid DXF file on paper D and B, one sheet more per differing abutment set;
//   4. every step string of a wide range of inputs is KaTeX (tex) valid;
//   5. a sweep of inputs: no NaN in a check, and the ratios move the right way.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, test, ROOT } from './harness.mjs';

const G = f => path.join(ROOT, 'apps/grs-ibs', f), St = f => path.join(ROOT, 'apps/steel-bridge', f), Ps = f => path.join(ROOT, 'apps/ps-bridge', f);
const W = loadShared('steps.js', 'report.js', 'dxf.js', 'bearing-loads.js', 'handoff-store.js', ...['model', 'loads', 'external', 'internal', 'diaphragm', 'settlement', 'layout', 'thermal', 'stage', 'mse', 'run', 'handoff', 'notes', 'drawings'].map(f => G(`engine/${f}.js`)), G('report/builders.js'));
const M = W.GRSModel, J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js'));

/* the variants the sweeps use */
const VAR = {
  start: () => M.defaults(),
  two: () => { const P = M.defaults(); P.same = false; P.abut[1].elev = 103; P.abut[1].courses = 24; P.abut[1].B = 10; P.abut[1].soil.phib = 30; P.owner = 'ridot'; P.site.water = true; Object.assign(P.stage, { crane: true, Pc: 70, pb: 4, pl: 6, xc: 9 }); return P; },
  skew: () => { const P = M.defaults(); P.bridge.skew = -20; P.dia.off = 0.25; P.dia.b = 4.5; P.dia.Ag = 40; P.dia.embL = 2; P.dia.cheek = 6; P.dia.top = 4; P.loads.PL = 10; P.site.As = 0.3; P.abut[0].batter = 0.2; return P; },
  rail: () => { const P = M.defaults(); P.owner = 'ridot'; Object.assign(P.site, { cross: 'rail', vc: 24, vcReq: 23, hc: 26, hcReq: 18, shelf: 4 }); P.crit.post = 35; P.loads.brLanes = 1; P.bridge.skew = 30; Object.assign(P.stage, { crane: true, Pc: 60 }); return P; },
  road: () => { const P = M.defaults(); P.owner = 'ridot'; P.site.cross = 'road'; P.therm.Kp = 7; P.therm.gEP = 1.35; P.stage.q = 750; P.stage.crane = true; return P; },
  test: () => { const P = M.defaults(); P.abut[0].cap = { mode: 'test', qn: 26, eps: 0.3 }; P.loads.llMode = 'manual'; P.loads.LL = 260; P.loads.heqMode = 'manual'; P.approach.mode = 'manual'; P.abut[0].soil.muMode = 'manual'; P.abut[0].soil.muRMode = 'manual'; P.abut[0].soil.cf = 300;
    P.abut[0].settle.layers[1].kind = 'clay'; P.abut[0].settle.relief = 300; P.abut[0].reinf.zones = [{ n: 9, L: 8 }, { n: 9, L: 11 }]; P.abut[0].global.fs = 1.62; return P; },
  short: () => { const P = M.defaults(); P.bridge.span = 22; P.bridge.nG = 3; P.bridge.S = 6; P.bridge.width = 17; P.bridge.road = 14; P.bridge.depth = 18; P.loads.DC = 40; P.loads.DCs = 25; P.loads.DW = 4; P.abut[0].courses = 8; P.dia.b = 2.5; P.dia.w = 2; P.dia.off = 0.25; P.therm.kMode = 'rest'; return P; }
};

test('the pull from the Steel Bridge app: its own bearingLoads and superGeometry payloads, one simple span', () => {
  const S = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'handoff-store.js', 'handoff-stale.js', 'bearing-loads.js', ...['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/analysis.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/hostale.js', 'ui/handoffs.js'].map(St));
  const D = S.SBDModel.defaultProject(), H = S.SBDHandoffs, many = { bl: H.blPayload(D), sg: H.sgPayload(D) }; assert.ok(many.bl.ok && many.sg.ok);
  assert.match(W.GRSHandoff.loadsOf(J(many.bl.payload)).error, /single-span/); assert.match(W.GRSHandoff.geomOf(J(many.sg.payload)).error, /single-span/);
  const P = S.SBDModel.defaultProject(), n0 = P.spans.lengths.length; assert.ok(n0 > 1); P.spans.lengths = [120]; if (Array.isArray(P.xs.skews)) P.xs.skews = [10, 10];
  const N = S.SBDModel.normalize ? S.SBDModel.normalize(P) : P, bl = H.blPayload(N), sg = H.sgPayload(N); assert.ok(bl.ok, bl.error); assert.ok(sg.ok, sg.error);
  const r = W.GRSHandoff.loadsOf(J(bl.payload)); assert.ok(r.ok, r.error); const F = k => r.fields.find(f => f.path === 'loads.' + k).value, sum = (l, f) => l.girders.reduce((t, g) => t + f(g), 0), L = bl.payload.lines; assert.equal(L.length, 2);
  near(F('DC'), Math.max(...L.map(l => sum(l, g => g.DC1 + g.DC2))), 0.02, 'DC'); near(F('DCs'), Math.max(...L.map(l => sum(l, g => g.DC1))), 0.02, 'DCs'); near(F('DW'), Math.max(...L.map(l => sum(l, g => g.DW))), 0.02, 'DW'); assert.ok(r.ab[0].LL > 0);
  const g = W.GRSHandoff.geomOf(J(sg.payload)); assert.ok(g.ok, g.error); const V = Object.fromEntries(g.fields.map(f => [f.path.replace('bridge.', ''), f.value]));
  assert.equal(V.span, 120); assert.equal(V.skew, 10); assert.equal(V.nG, N.xs.nb); assert.equal(V.type, 'steel'); near(V.width, N.xs.bays.reduce((a, b) => a + b, 0) + N.xs.ohL + N.xs.ohR, 0.002, 'width'); assert.ok(V.depth > 20 && V.road < V.width);
  // GRSB: what a loads hand-off alone gives (the geometry not sent), the owner, the sidewalk warning, hand-offs sent far apart
  const part = W.GRSHandoff.partOf(J(bl.payload)); assert.deepEqual(J(part.fields.map(f => [f.path, f.value])), [['bridge.span', 120], ['bridge.type', 'steel']]); assert.equal(part.n, N.xs.nb); assert.deepEqual([r.n, r.span], [N.xs.nb, 120]); assert.match(W.GRSHandoff.partOf(J(many.bl.payload)).error, /single-span/);
  assert.ok(!g.fields.some(f => f.path === 'owner')); [['RIDOT', 'ridot'], ['MassDOT', 'massdot'], ['CTDOT', 'ctdot']].forEach(([a, b]) => { const p = J(sg.payload); p.ownerRules = { owner: a }; delete p.contentHash; assert.equal(W.GRSHandoff.geomOf(p).fields.find(f => f.path === 'owner').value, b); });
  const pl = J(bl.payload); assert.ok(!r.warnings.some(w => /sidewalk/.test(w))); pl.lines.forEach(l => l.girders.forEach(q => { q.separate = { PL: 5, PLmin: 0 }; })); const rp = W.GRSHandoff.loadsOf(pl); assert.equal(rp.fields.find(f => f.path === 'loads.PL').value, 5 * N.xs.nb); assert.ok(rp.warnings.some(w => /sidewalk/.test(w)));
  assert.equal(W.GRSHandoff.apart({ producedAt: '2026-12-12T10:00:00Z' }, { producedAt: '2026-12-30T10:00:00Z' }), true); assert.equal(W.GRSHandoff.apart({ producedAt: '2026-12-30T10:00:00Z' }, { producedAt: '2026-12-30T10:00:05Z' }), false);
  const Q = M.defaults(); r.fields.concat(g.fields).forEach(f => { assert.notEqual(M.get(Q, f.path), undefined, f.path); M.set(Q, f.path, f.value); }); const R = W.GRSRun.run(Q); R.checks.forEach(c => assert.ok(c.ratio == null || isFinite(c.ratio), c.id));
});

test('the pull from the PS Bridge app: a payload with a concrete section, haunch at the bearings, unequal skews and spacings', () => {
  const g = { _schema: 'bridge-super-geometry', schemaVersion: 1, producer: 'PS-Beam', producedAt: '2026-12-30T00:00:00Z', project: { name: 'Made up', bridgeId: '' }, units: { length: 'ft', skew: 'deg', deck: 'in', section: 'in', curb: 'in', height: 'in' }, spans: [90], continuity: 'simple',
    supports: [{ id: 'Abut. 1', x: 0, skew: -5, joint: 'end', depth: 45 }, { id: 'Abut. 2', x: 90, skew: -8, joint: 'end', depth: 45 }], girders: { count: 4, spacings: [8, 8.5, 8], ohL: 3, ohR: 3.25 }, edges: { L: { type: 'barrier', width: 1.5 }, R: { type: 'barrier', width: 1.5 } },
    deck: { ts: 8, total: 8.5, haunch: 2, haunchBrg: 3.25 }, section: { depth: 45, bf: 40, tf: 6, tw: 7, atSupports: [45, 45], spanMax: [45], material: 'prestressed concrete' } };
  const r = W.GRSHandoff.geomOf(g); assert.ok(r.ok, r.error); const V = Object.fromEntries(r.fields.map(f => [f.path.replace('bridge.', ''), f.value]));
  assert.deepEqual([V.type, V.skew, V.S, V.haunch, V.deckT, V.width, V.road], ['ps', -8, 8.5, 3.25, 8.5, 30.75, 27.75]); assert.equal(r.warnings.filter(w => /skews|spacings/.test(w)).length, 2);
});

test('bridge inputs that cannot all be right: named, the verdict and the Report say the results are not valid', () => {
  const I = f => { const P = M.defaults(); f(P); return W.GRSRun.run(P); }; Object.keys(VAR).forEach(k => assert.deepEqual(J(W.GRSRun.issues(VAR[k]())), [], k));
  const a = I(P => { P.bridge.nG = 11; }); assert.equal(a.issues.length, 1); assert.match(a.issues[0], /11 girders at 7\.25 ft take 72\.5 ft, but the bridge is 34 ft wide/); assert.equal(a.status, 'fail'); assert.match(W.GRSRun.verdict(a).t, /not valid yet/);
  const t = W.SharedReport.text(W.SharedReport.build(W.GRSReport.model(a))); assert.match(t, /72\.5 ft/); assert.match(t, /not valid yet/);
  const src = (n, span) => P => { P.loads.DC = 300; P.loads.src = { pid: 'x', parts: { loads: { producer: 'Steel Bridge Design', vals: [300, 200, 20, 0], n, span } } }; };
  assert.match(I(src(11, 114)).issues[0], /for 11 girders and a 114 ft span\. The Bridge tab has 5 girders and 80 ft/); assert.deepEqual(J(I(src(5, 80)).issues), []); assert.deepEqual(J(I(P => { src(11, 114)(P); P.loads.DC = 310; }).issues), [], 'loads entered by hand since');
  assert.match(I(P => { P.bridge.road = 36; }).issues[0], /wider than the bridge/);
});

test('the Report: references resolve, nothing repeated, no NaN or undefined', () => {
  Object.keys(VAR).forEach(k => { const r = W.GRSRun.run(VAR[k]()), d = W.SharedReport.build(W.GRSReport.model(r)); assert.deepEqual(J(d.unresolved || []), [], k); assert.deepEqual(J(d.duplicates || d.dup || []), [], k); const t = W.SharedReport.text(d); assert.ok(t.length > 8000, k); assert.equal(/Accelerated Bridge Construction \(2018\)/.test(t), r.P.owner === 'ridot', k + ': the ABC guide note for RIDOT only'); assert.ok(!/NaN|undefined|Infinity|\[object/.test(t), k + ': ' + (t.match(/.{40}(NaN|undefined|Infinity|\[object).{40}/) || [])[0]); });
});

test('the drawings: a valid DXF on both papers; the second abutment gets its own sheets when it differs', () => {
  Object.keys(VAR).forEach(k => ['D', 'B'].forEach(paper => { const r = W.GRSRun.run(VAR[k]()), B = W.GRSDrawings.build(r, { paper }), v = W.SharedDxf.validate(B.D.toDXF()); assert.ok(v.ok, `${k} ${paper}: ${v.errors.slice(0, 2)}`); assert.equal(B.sheets.length, k === 'two' ? 7 : 4, k);
    B.sheets.forEach(s => { const b = B.D.bbox(s.i0, s.i1); assert.ok(b[0] >= s.ox - 1e-6 && b[2] <= s.ox + s.W + 1e-6 && b[1] >= -1e-6 && b[3] <= s.H + 1e-6, `${k} ${paper} ${s.id} is inside its sheet`); }); }));
});

test('every worked step is valid KaTeX', () => {
  const bad = [], seen = new Set(), T = (s, w) => { if (!s || seen.has(s)) return; seen.add(s); try { katex.renderToString(s, { throwOnError: true, strict: 'ignore' }); } catch (e) { bad.push(`${w}: ${s} (${e.message.slice(0, 80)})`); } };
  Object.keys(VAR).forEach(k => { const r = W.GRSRun.run(VAR[k]()); r.ab.forEach(A => [A.R.ll.steps, A.R.st.steps, A.R.stepsGeom, A.R.steps, A.X.steps, A.X.stepsEcc, A.X.stepsEq, A.I.steps, A.I.stepsDef, A.I.stepsT, A.D.steps, A.SE.steps, r.diff.steps, r.slide.steps, r.push.steps, r.twist && r.twist.steps, A.G.steps, A.G.stepsC, A.M.steps].forEach(L => (L || []).forEach(s => { T(s.sym, s.id); T(s.eq, s.id); T(s.sub, s.id); }))); });
  assert.deepEqual(bad, []); assert.ok(seen.size > 150);
});

test('a sweep: ratios are finite and move the right way', () => {
  const run = f => { const P = M.defaults(); f(P); const r = W.GRSRun.run(P); r.checks.forEach(c => assert.ok(c.ratio == null || isFinite(c.ratio), c.id)); return Object.fromEntries(W.GRSRun.rows(r).map(c => [c.id, c.ratio])); }, b = run(() => {});
  const up = (n, f, ids) => { const q = run(f); ids.forEach(i => assert.ok(q[i] > b[i], `${n}: ${i} ${b[i]} -> ${q[i]}`)); }, dn = (n, f, ids) => { const q = run(f); ids.forEach(i => assert.ok(q[i] < b[i], `${n}: ${i} ${b[i]} -> ${q[i]}`)); };
  up('more DC', P => { P.loads.DC *= 1.5; }, ['ex.s3', 'in.s4', 'in.s5', 'tr.s8', 'df.s6', 'se.s']); up('taller', P => { P.abut[0].courses = 26; }, ['ex.s1', 'ex.s2', 'ex.s3']); up('weaker retained soil', P => { P.abut[0].soil.phib = 28; }, ['ex.s1', 'ex.s2', 'stage.s1', 'stage.s2', 'stage.se']); up('hotter', P => { P.therm.tmax = 140; }, ['tp.m', 'tp.v']); dn('closer side bars', P => { P.dia.sfSp = 6; }, ['tp.m']);
  dn('longer base', P => { P.abut[0].B = 12; }, ['ex.s1', 'ex.s2', 'ex.s3', 'stage.s1', 'stage.s2', 'stage.se']); dn('wider strip', P => { P.dia.b = 5.5; P.dia.off = 1.25; }, ['in.s4', 'in.s5']); dn('stronger geosynthetic', P => { P.abut[0].reinf.Tf = 7200; }, ['in.s4', 'tr.s8']); up('more girder load', P => { P.loads.DC *= 2; P.loads.DCs *= 2; }, ['dd.as', 'dd.v1', 'dd.cs', 'dd.v2']);
});
