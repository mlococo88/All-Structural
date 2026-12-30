// GRS-IBS Abutment (apps/grs-ibs): the parts the FHWA guide's examples do not cover: HL-93 reaction, the concrete strip and its
// reinforced concrete design, settlement, the reinforcement schedule, the saved project format.
//   node tests/engine/run.mjs grsibs
//
// Hand checks (calculator):
// A. HL-93 on an 80 ft span, 30.67 ft roadway: truck 32 + 32(66/80) + 8(52/80) = 32 + 26.4 + 5.2 = 63.6; tandem 25 + 25(76/80) = 48.75;
//    lane 0.64(80)/2 = 25.6; one lane 63.6(1.33) + 25.6 = 110.188; 2 lanes (int 30.67/12), m = 1.00: 2 × 1.00 = 2.0 (1 × 1.20 = 1.2): 220.376 kip.
// B. Strip: 34 ft, footing 4 ft × 18 in, diaphragm 3 ft × (1 + 40 + 2)/12 = 3.5833 ft, 0.150 kcf: 0.15(4)(1.5)(34) = 30.6; 0.15(3)(3.5833)(34) =
//    54.825; total 85.425 kip.
// C. Inverted beam, 3 equal spans s = 10, no overhang, w = 1: m2 = m3 = s²/10 = 10; end reactions 0.4s = 4, inner 1.1s = 11; between, 0.08s² = 8.
// D. Footing alone, 7 #6 (3.08 in²), b 48, d = 18 − 3 − 0.625 − 0.375 = 14.0: a = 3.08(60)/(0.85(4)(48)) = 1.1324; M_r = 0.9(3.08)(60)(14 − 0.5662)/12 = 186.19 kip-ft.
// E. Hough, one layer 5 ft thick, C' 100, γ' 60 pcf, σ'o at its middle 0.15 + 0.15 = 0.30 ksf, Δσ under a strip of B' = 10 ft, q 2 ksf, z = 2.5:
//    α = 2 atan(5/2.5) = 2.21430; I = (2.21430 + 0.8)/π = 0.95948; Δσ = 1.91896; ΔH = 60/100 log10(2.21896/0.30) = 0.6(0.86904) = 0.52142 in.
// F. The bridge sliding on its beds, starting project, both ends alike: BR = 2 lanes × 1.00 × 0.25(72) = 36 kip; K_ab(34°) = 0.28271, H_rb = 5.75 ft,
//    L_s = 34 ft: E = 0.5(0.140)(0.28271)(5.75²)(34) = 22.246; q_t = 0.120(3 − 2.1042/10) = 0.33475 ksf, E_S = 0.33475(0.28271)(5.75)(34) = 18.502;
//    H_u = 1.75(36) + 1.50(22.246) + 1.75(18.502) − 0.90(22.246) = 108.73 kip. V = 2(0.90(260.425) + 0.65(20)) = 494.77; μ = (2/3) tan 42° = 0.60027;
//    R_R = 0.80(0.60027)(494.77) = 237.59 kip; 108.73/237.59 = 0.458.
import assert from 'node:assert/strict';
import { test, loadShared, ROOT } from './harness.mjs';

const E = ['model', 'loads', 'external', 'internal', 'diaphragm', 'settlement', 'layout', 'run', 'size'].map(f => `${ROOT}/apps/grs-ibs/engine/${f}.js`);
const w = loadShared('steps.js', ...E);
const near = (v, t, tol, what) => assert.ok(Math.abs(v - t) <= tol, `${what || ''}: ${v} against ${t}`);
const val = (steps, id) => steps.find(s => s.id === id).value;

test('A: HL-93 reaction of the simple span, lanes and multiple presence', () => {
  const P = w.GRSModel.defaults(), l = w.GRSLoads.hl93(P);
  near(l.Rt, 63.6, 1e-9); near(l.Rm, 48.75, 1e-9); near(l.Rl, 25.6, 1e-9); near(l.R1, 110.188, 1e-9); assert.equal(l.NL, 2); near(l.R, 220.376, 1e-9);
  assert.equal(w.GRSLoads.lanesOf(20), 2); assert.equal(w.GRSLoads.lanesOf(19.9), 1); assert.equal(w.GRSLoads.lanesOf(24), 2); assert.equal(w.GRSLoads.lanesOf(36), 3);
  P.bridge.road = 60; near(w.GRSLoads.hl93(P).mN, 3.25, 1e-9, '5 lanes at 0.65 govern over 4 (2.6) and 3 (2.55)');
  P.bridge.span = 20; const s = w.GRSLoads.hl93(P); near(s.Rt, 32 + 32 * 6 / 20, 1e-9, 'the third axle is off a 20 ft span'); near(s.Rm, 45, 1e-9);
});
test('B: weight of the concrete strip, pressures and equilibrium', () => {
  const P = w.GRSModel.defaults(), R = w.GRSLoads.bed(P, 0);
  near(R.st.WD, 85.425, 1e-9); near(R.QDC, 175 + 85.425, 1e-9); near(R.qs * 4 * 34, R.Q, 1e-9, 'a centred strip: uniform pressure');
  near(R.qu, (1.25 * 260.425 + 1.5 * 20 + 1.75 * 220.376) / 136, 1e-9);
  P.dia.off = 0; const e = w.GRSLoads.bed(P, 0); assert.ok(e.ecc && e.qs > R.qs, 'an eccentric diaphragm raises the pressure'); near(e.sv.q * e.sv.be * 34, e.Q, 1e-9, 'equilibrium on b − 2e');
  P.bridge.skew = 30; near(w.GRSLoads.strip(P).Ls, 34 / Math.cos(Math.PI / 6), 1e-9);
});
test('C: the inverted beam: known continuous beam values, equilibrium, and the equal-load bound', () => {
  const u = w.GRSDiaphragm.unit(4, 10, 0, 0);
  [0, 10, 10, 0].forEach((v, i) => near(u.A.at[i], v, 1e-9, 'support moment')); [4, 11, 11, 4].forEach((v, i) => near(u.A.R[i], v, 1e-9, 'reaction')); near(u.A.top, 8, 1e-9);
  const v = w.GRSDiaphragm.unit(5, 7.25, 2.5, 2.5); near(v.A.R.reduce((a, b) => a + b, 0), 34, 1e-9); near(v.B.R[0], 6.8, 1e-9); near(v.A.at[0], 3.125, 1e-9); near(v.B.top, 9.18, 1e-9);
  near(w.GRSDiaphragm.unit(2, 10, 3, 3).A.at[1], 4.5, 1e-9, 'two girders');
});
test('D: footing alone: flexure by hand, and every resistance is finite', () => {
  const P = w.GRSModel.defaults(), r = w.GRSRun.run(P), D = r.ab[0].D;
  near(D.f1b.Mr, 186.19, 0.02); near(D.w1, 1.25 * 118 / 34, 1e-9);
  D.steps.forEach(s => assert.ok(s.value === null || Number.isFinite(s.value), s.id));
});
test('E: settlement: Hough and consolidation of one sublayer by hand', () => {
  const SE = w.GRSSettlement; near(SE.infl(10, 2.5), 0.95948, 1e-4); assert.equal(SE.infl(10, 0), 1);
  const P = w.GRSModel.defaults(), R = w.GRSLoads.bed(P, 0), X = w.GRSExternal.external(P, R);
  // scale: a service load of 2 ksf on 10 ft, no eccentricity
  const R2 = { ...R, g: { ...R.g, Br: 10 }, a: { ...R.a, Df: 2.5, soil: { ...R.a.soil, gf: 60 }, settle: { relief: 0, layers: [{ name: 'x', t: 5, g: 60, kind: 'hough', C: 100, Cc: 0.3, Cr: 0.05, e0: 1, sp: 1 }] } } };
  const X2 = { ...X, Hr: 0, max: { parts: [{ V: 20, x: 0 }] } }; near(SE.settlement(P, R2, X2).S, 0.52142, 2e-4);
  R2.a.settle.layers[0].kind = 'clay';   // 60/(1 + 1) [0.05 log10(1/0.3) + 0.3 log10(2.21896/1)] = 30(0.026144 + 0.103857) = 3.90003 in
  near(SE.settlement(P, R2, X2).S, 3.90003, 2e-3);
});
test('the reinforcement schedule: every course once, never shorter than the base, inside the cut', () => {
  for (const [N, B, cut, nz] of [[18, 8, 1, 4], [36, 8, 0.67, 5], [10, 6, 0.25, 3], [24, 7, 1.5, 1]]) {
    const P = w.GRSModel.defaults(), a = P.abut[0]; Object.assign(a, { courses: N, B, cut }); a.reinf.nz = nz;
    const r = w.GRSRun.run(P).ab[0].sch; assert.ok(r.ok); assert.equal(r.layers.length, N); r.zones.forEach(z => { assert.ok(z.L >= B && z.L <= z.av + 1e-9, `${z.L} in ${z.av}`); });
    for (let i = 1; i < r.zones.length; i++) assert.ok(r.zones[i].L >= r.zones[i - 1].L, 'lengths do not decrease upward');
  }
  const P = w.GRSModel.defaults(); P.abut[0].reinf.zones = [{ n: 9, L: 8 }, { n: 8, L: 10 }]; assert.equal(w.GRSRun.run(P).ab[0].sch.ok, false, 'a schedule that misses a course is reported');
  assert.equal(w.GRSRun.run(P).checks.find(c => c.step === 'layout').st, 'fail');
});
test('the bearing bed: a weak geosynthetic needs it, and its depth is found', () => {
  const P = w.GRSModel.defaults(); P.abut[0].reinf.Tf = 2400; P.abut[0].reinf.T2 = 700; P.abut[0].reinf.bedN = 2; const I = w.GRSRun.run(P).ab[0].I;
  assert.ok(I.need > 2 && !I.bedOK, String(I.need)); P.abut[0].reinf.bedN = I.need; assert.ok(w.GRSRun.run(P).ab[0].I.bedOK);
});
test('project: defaults run, round trip, older or partial files, a foreign file refused, Abutment 2 follows Abutment 1', () => {
  const M = w.GRSModel, P = M.defaults(), r = w.GRSRun.run(P);
  assert.equal(r.checks.filter(c => c.st === 'fail').map(c => c.label).join('; '), '', 'the starting example passes'); assert.equal(r.status, 'open', 'global stability is not entered');
  const f = JSON.parse(JSON.stringify(M.toFile(P))); assert.equal(JSON.stringify(M.fromFile(f).project), JSON.stringify(P));
  const part = M.normalize({ schema: M.SCHEMA, v: 1, bridge: { span: 60 }, abut: [{ B: 9 }], later: 1 }); assert.equal(part.bridge.span, 60); assert.equal(part.bridge.width, 34); assert.equal(part.abut[1].B, 9); assert.equal(part.later, 1, 'unknown fields are kept');
  assert.throws(() => M.fromFile({ format: 'crane-pick.project', project: {} })); assert.throws(() => M.normalize({ schema: M.SCHEMA, v: 99 }));
  P.abut[1].B = 20; P.abut[1].elev = 90; assert.equal(M.abutOf(P, 1).B, P.abut[0].B); assert.equal(M.abutOf(P, 1).elev, 90); P.same = false; assert.equal(M.abutOf(P, 1).B, 20);
  const st = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } }; M.save(st, P); assert.equal(M.load(st).source, 'saved');
  st.m[M.KEYS.current] = '{bad'; const l = M.load(st); assert.ok(l.unreadable); assert.equal(st.m[M.KEYS.unreadable], '{bad', 'an unreadable autosave is kept');
  Object.values(M.KEYS).forEach(k => assert.ok(k.startsWith('grsibs.'), k));
});
test('F: the bridge sliding on its beds under braking and the approaches', () => {
  const P = w.GRSModel.defaults(), s = w.GRSRun.run(P).slide, v = id => val(s.steps, id);
  near(v('br.B'), 36, 1e-9); near(v('br.E'), 22.246, 0.001); near(v('br.S'), 18.502, 0.002); near(v('br.H'), 108.73, 0.01); near(v('br.V'), 494.77, 0.01); near(v('br.R'), 237.59, 0.03); near(s.s, 0.4576, 0.0002);
  P.loads.brLanes = 1; near(val(w.GRSRun.run(P).slide.steps, 'br.B'), 21.6, 1e-9, 'one lane, m = 1.20'); P.loads.brLanes = 0; P.bridge.span = 500; near(val(w.GRSRun.run(P).slide.steps, 'br.B1'), 0.05 * (72 + 320), 1e-9, '5 % of the truck and lane on a long span');
  const Q = w.GRSModel.defaults(); Q.same = false; Q.abut[1].soil.phib = 28; const a = w.GRSRun.run(Q).slide, X = JSON.parse(JSON.stringify(Q)); X.abut.reverse(); const b = w.GRSRun.run(X).slide;
  near(a.s, b.s, 1e-12, 'the worse direction, whichever end it is'); assert.ok(a.s > s.s); assert.match(a.steps.find(q => q.id === 'br.E').label, /Abutment 2/); assert.match(b.steps.find(q => q.id === 'br.E').label, /Abutment 1/);
});
test('the crossing is asked; a value that is needed and not entered is "not entered", not a pass', () => {
  const M = w.GRSModel, P = M.defaults(), c = id => w.GRSRun.run(P).checks.find(q => q.id === id), lim = id => w.GRSRun.run(P).ab[0].lim.find(l => l.id === id);
  assert.equal(c('cross').st, 'open'); assert.equal(c('layout').st, 'pass'); P.site.cross = 'other'; assert.equal(c('cross'), undefined); assert.equal(lim('vc'), undefined);
  P.site.cross = 'rail'; assert.equal(lim('vc').ok, null); assert.equal(lim('hc').ok, null); assert.equal(c('layout').st, 'open'); Object.assign(P.site, { vc: 23.5, vcReq: 23, hc: 20 }); assert.equal(lim('vc').ok, true); assert.equal(c('layout').st, 'open');
  P.site.hcReq = 21; assert.equal(lim('hc').ok, false); assert.equal(c('layout').st, 'fail'); P.site.hcReq = 18; assert.equal(c('layout').st, 'pass'); assert.equal(lim('cw').ok, false); assert.equal(lim('cw').kind, 'advise'); P.site.hc = 27.4; assert.equal(lim('cw').ok, true);
  P.site.cross = 'water'; assert.equal(lim('scour').ok, false); P.owner = 'ridot'; assert.equal(lim('riw').ok, false); P.site.cross = 'rail'; assert.equal(lim('riw').ok, true, 'RIDOT does not bar a railroad'); P.site.water = true; assert.equal(lim('riw').ok, false);
  // a project saved before the question: its water tick is the answer; one without it is asked
  const old = M.defaults(); ['cross', 'vc', 'vcReq', 'hc', 'hcReq', 'barrier', 'shelf'].forEach(k => delete old.site[k]); delete old.loads.brLanes; delete old.crit.post; assert.equal(M.normalize(old).site.cross, ''); assert.equal(M.normalize(old).loads.brLanes, 0); assert.equal(M.normalize(old).crit.post, null);
  old.site.water = true; assert.equal(M.normalize(old).site.cross, 'water'); const nw = M.defaults(); nw.site.cross = 'rail'; nw.site.water = true; assert.equal(M.normalize(nw).site.cross, 'rail');
});
test('RIDOT (BDM 2026): 2 ft setback and footing, 4 ft frost depth, inspection space, barrier, settlement after construction', () => {
  const P = w.GRSModel.defaults(), A = P.abut[0], run = () => w.GRSRun.run(P), lim = id => run().ab[0].lim.find(l => l.id === id), c = id => run().checks.find(q => q.id === id); assert.equal(lim('rit'), undefined); assert.equal(c('sd.ps1'), undefined);
  P.owner = 'ridot'; P.site.cross = 'road'; ['ria', 'rit', 'rid', 'rib', 'rif'].forEach(k => { assert.equal(lim(k).ok, false, k); assert.equal(lim(k).kind, 'must', k); }); assert.equal(lim('ris').ok, null);
  A.ab = 24; P.dia.tf = 24; A.Df = 4; P.site.barrier = true; A.face.type = 'custom'; ['ria', 'rit', 'rid', 'rib', 'rif'].forEach(k => assert.equal(lim(k).ok, true, k));
  // facing 18 × 7.625/12 = 11.4375 ft: shelf 3 + (11.4375 − 8)/4 = 3.859 ft; grade to girders 12.104 − (4 − 2.5) + (24 + 1)/12 = 12.6875 ft
  P.site.shelf = 3.85; assert.equal(lim('ris').ok, false); P.site.shelf = 3.86; assert.equal(lim('ris').ok, true); assert.equal(lim('ric').val, '12.69 ft'); assert.equal(lim('rik').val, '2.75 ft', '(8 + 24 + 1)/12'); assert.equal(lim('rik').kind, 'advise'); A.courses = 9; assert.equal(lim('ris').lim.slice(0, 8), '≥ 3 ft ('); A.courses = 18;
  // average height, 34 + 2(4) = 42 ft of face at 11.4375 and 40 ft of wing wall at 11.4375 + 8/12 + 6.25: (480.375 + 734.167)/82 = 14.81 ft
  assert.equal(lim('riv').val, '14.81 ft'); P.site.hc = 8; assert.equal(lim('rio').ok, true, 'a barrier'); assert.equal(lim('rip').kind, 'advise');
  assert.equal(c('sd.ps1').st, 'open'); assert.equal(c('sd.ps2').st, 'open'); P.crit.post = 0; assert.equal(c('sd.ps1').st, 'pass'); P.crit.post = 100; const d = run().diff; near(d.post.s1, Math.max(d.t1, d.t2), 1e-9); near(d.post.s2, d.d / 0.5, 1e-9); assert.equal(c('sd.ps1').st, d.t1 <= 1 ? 'pass' : 'fail');
  P.crit.post = 40; near(run().diff.post.s2, 0.4 * run().diff.d / 0.5, 1e-9);
});
test('sizes that pass: only what is needed, nothing smaller, the project itself untouched', () => {
  const M = w.GRSModel, S = P => w.GRSSize.size(P), J = x => JSON.parse(JSON.stringify(x)), names = z => J(z.changes.map(c => c.path)), fails = P => J(w.GRSRun.run(P).checks.filter(c => c.st === 'fail').map(c => c.id));
  assert.deepEqual(names(S(M.defaults())), [], 'a design that passes is left alone');
  const P = M.defaults(); P.loads.DC = 420; const t = JSON.stringify(P); assert.ok(fails(P).includes('in.s5')); const z = S(P); assert.equal(JSON.stringify(P), t, 'works on a copy'); assert.deepEqual(names(z).slice(0, 2), ['dia.b', 'dia.off']); assert.ok(z.runs < 60, String(z.runs));
  const Q = J(P); z.changes.forEach(c => { assert.equal(M.get(P, c.path), c.from); assert.ok(c.why.length, c.path); M.set(Q, c.path, c.to); }); assert.deepEqual(fails(Q), []); assert.deepEqual(J(z.left.filter(c => c.st === 'fail')), []); assert.equal(Q.dia.off, (Q.dia.b - Q.dia.w) / 2);
  const N = J(Q); N.dia.b -= 0.25; N.dia.off = (N.dia.b - N.dia.w) / 2; assert.ok(fails(N).length, '3 in narrower does not pass'); assert.deepEqual(names(S(Q)), [], 'nothing more to do');
  // RIDOT: the minimums of the manual; the facing type and the railroad's clearances are left to the engineer
  const R = M.defaults(); R.owner = 'ridot'; R.site.cross = 'rail'; const y = S(R); assert.deepEqual(J(y.changes.map(c => [c.path, c.to])), [['dia.tf', 24], ['abut.0.ab', 24], ['abut.0.Df', 4]]); assert.deepEqual(J(y.left.filter(c => c.st === 'fail').map(c => c.id)), ['lim.rif']); assert.ok(y.left.some(c => c.id === 'lim.vc' && c.st === 'open'));
  // two abutments: each its own base; a check that no size meets leaves the sizes as they were
  const T = M.defaults(); T.same = false; T.abut[1].courses = 28; T.abut[1].soil.phif = 26; const x = S(T); assert.ok(names(x).includes('abut.1.B') && !names(x).includes('abut.0.B')); x.changes.forEach(c => M.set(T, c.path, c.to)); assert.deepEqual(fails(T), []);
  const V = M.defaults(); V.abut[0].settle.layers.forEach(q => { q.C = 40; }); const v = S(V); assert.deepEqual(names(v), []); assert.ok(v.left.find(c => c.id === 'se.s').tried);
  // weak geosynthetic: the bearing bed first, then the strength
  const W = M.defaults(); Object.assign(W.abut[0].reinf, { Tf: 2000, T2: 500, bedN: 2 }); const u = S(W); u.changes.forEach(c => M.set(W, c.path, c.to)); assert.deepEqual(fails(W), []); assert.ok(names(u).includes('abut.0.reinf.bedN')); assert.equal(W.abut[0].reinf.Tf % 100, 0);
  const I = M.defaults(); I.bridge.nG = 11; assert.ok(S(I).issues.length, 'inputs that do not agree are not sized');
});
test('steps: unique ids in each scope, and every pass / fail matches its ratio', () => {
  const r0 = w.GRSRun.run(w.GRSModel.defaults()), A = r0.ab[0];
  [A.R.steps, A.R.stepsGeom, A.R.st.steps, A.R.ll.steps, A.X.steps, A.X.stepsEcc, A.X.stepsEq, A.I.steps, A.I.stepsDef, A.I.stepsT, A.D.steps, A.SE.steps, r0.slide.steps].forEach(l => {
    assert.equal(new Set(l.map(s => s.id)).size, l.length); l.filter(s => s.ratio).forEach(s => assert.equal(s.ok, s.value <= 1, s.id));
  });
});
