// UWS (engineer request 2026-12-02): Steel Bridge (apps/steel-bridge), uncoated weathering steel (owner rule ws.sac, RIDOT BDM 6.2.1,
// 6.4.2). Setting materials.wsUncoated 'auto' | 'yes' | 'no' (absent = 'no': a project saved before is unchanged; a new project 'auto':
// on with RIDOT and a weathering grade). On: every check uses the design plates, t_w − 1/16, t_t − 1/16, t_b − 1/8 in (stiffeners
// − 1/16 in); self-weight and analysis stiffness use the plates as ordered; Auto design sizes ordered plates with the owner minimums
// + the sacrificial thickness. Hand check on the built-in example (RIDOT), segment 1 (16 × 3/4, 60 × 9/16, 16 × 1 1/8 in).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'engine/autodesign.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'ui/welds.js', 'ui/factored.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
const M = W.SBDModel;
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const mk = (ws, owner = 'RIDOT') => { const P = M.defaultProject(); P.ownerRules.owner = owner; if (ws != null) P.materials.wsUncoated = ws; return P; };
const flex = P => { const F = W.SBDFlexureUI.build({ P, g: 0, src: 'analysis', method: 'auto' }); assert.ok(!F.err, F.err); return F; };
const at43 = F => F.rows.find(q => Math.abs(q.x - 43) < 1e-6);

test('UWS: wsOf: owner, mode and grade; a project saved before (absent) is off; a new project is automatic', () => {
  assert.equal(M.wsOf(mk(null)), null, 'absent = no');
  assert.equal(M.wsOf(mk('no')), null);
  assert.equal(M.wsOf(mk('yes', 'AASHTO')), null, 'no owner rule');
  assert.equal(M.wsOf(mk('auto', 'MassDOT')), null, 'no owner rule');
  const W1 = M.wsOf(mk('auto')); assert.deepEqual([W1.t, W1.w, W1.b, W1.s, W1.auto], [0.0625, 0.0625, 0.125, 0.0625, true]);
  const P50 = mk('auto'); P50.materials.steel = { top: '50', bot: '50', web: '50' }; assert.equal(M.wsOf(P50), null, 'auto: no weathering grade');
  P50.materials.wsUncoated = 'yes'; assert.ok(M.wsOf(P50) && !M.wsOf(P50).weath, 'yes: on whatever the grade');
  const PH = mk('auto'); PH.materials.steel.bot = 'HPS70W'; PH.materials.steel.top = PH.materials.steel.web = '50'; assert.ok(M.wsOf(PH), 'HPS70W is weathering');
  const N = M.newProject(); assert.equal(N.materials.wsUncoated, 'auto'); assert.equal(M.wsOf(N), null, 'new project, AASHTO: off');
  N.ownerRules.owner = 'RIDOT'; assert.ok(M.wsOf(N), 'new project, RIDOT, 50W: on');
  assert.equal(M.defaultProject().materials.wsUncoated, undefined, 'the built-in example (engine baselines) is unchanged');
  assert.ok(M.validate(mk('maybe')).errors.some(e => e.path === 'materials.wsUncoated'));
  const T = mk('yes'); T.girders[0].segments[0].tw = 0.0625; assert.ok(M.validate(T).errors.some(e => e.path === 'girders.0.segments.0.tw'), 'net t_w ≤ 0 is an input error');
  assert.equal(M.validate(mk('yes')).errors.length, 0);
});

test('UWS: hand check, segment 1 steel section and M_p (net plates); worked steps ws.*', () => {
  const s = mk('auto').girders[0].segments[0], Wn = M.wsOf(mk('auto')), p = M.netPlates(s, Wn);
  // t_w = 0.5625 − 0.0625 = 0.5000; t_t = 0.75 − 0.0625 = 0.6875; t_b = 1.125 − 0.125 = 1.0000 in
  assert.equal([p.tw, p.topT, p.botT, p.D, p.topB, p.botB].join(), [0.5, 0.6875, 1, 60, 16, 16].join()); assert.equal(JSON.stringify(p.tF), JSON.stringify({ tw: 0.5625, topT: 0.75, botT: 1.125 }));
  assert.equal(M.netPlates(s, null), s, 'off: the same object');
  const st = W.SBDSections.netSteps(s, Wn, 'RIDOT BDM 6.2.1'); assert.equal(st.map(q => q.id).join(), 'ws.tw,ws.topT,ws.botT'); assert.equal(st.map(q => q.value).join(), '0.5,0.6875,1');
  const A = q => W.SBDSections.steel(q).A;
  // A gross = 16(0.75) + 60(0.5625) + 16(1.125) = 12 + 33.75 + 18 = 63.75 in²; net = 16(0.6875) + 60(0.5) + 16(1.0) = 11 + 30 + 16 = 57.00 in²
  near(A(s), 63.75, 1e-12, 'A gross'); near(A(p), 57.0, 1e-12, 'A net');
});

test('UWS: Flexure uses the net plates; the dead-load moments (self-weight, stiffness) are those of the plates as ordered', () => {
  const F0 = flex(mk(null)), F1 = flex(mk('auto')), r0 = at43(F0), r1 = at43(F1);
  assert.deepEqual([r0.tw, r0.topT, r0.botT], [0.5625, 0.75, 1.125]); assert.deepEqual([r1.tw, r1.topT, r1.botT], [0.5, 0.6875, 1]);
  assert.equal(r1.MDC1, r0.MDC1, 'M_DC1 identical (self-weight and stiffness of the ordered plates)'); assert.equal(r1.Mu, r0.Mu, 'M_u identical');
  near(r0.Mn, 9299.43, 0.01, 'M_n gross'); near(r1.Mn, 8239.28, 0.01, 'M_n net'); assert.ok(F1.gov.gov.ratio > F0.gov.gov.ratio);
  const Fy = flex(mk('yes', 'AASHTO')); assert.equal(JSON.stringify(Fy.rows.map(r => r.checks)), JSON.stringify(flex(mk(null, 'AASHTO')).rows.map(r => r.checks)), 'AASHTO: no rule, identical');
});

test('UWS: Shear (web and stiffeners), welds (FW4 on the ordered plates), Auto design limits', () => {
  const S = W.SBDShearUI.build({ P: mk('auto'), g: 0 }); assert.ok(!S.err, S.err);
  assert.ok(S.stations.every(q => q.tw === 0.5), 'shear: net web');
  const TS = S.TS && (S.TS.types ? Object.values(S.TS.types) : []); assert.ok(TS.length && TS.every(t => t.tpF > 0 && Math.abs(t.tpF - t.tp - 0.0625) < 1e-12), 'stiffener design thickness t_p − 1/16 in');
  // FW4: a 13/16 in top flange as ordered (net 3/4 in): Table 6.13.3.4-1 on the ordered plate, over 3/4 in: 5/16 in
  const P = mk('auto'); P.girders[0].segments.forEach(s => { if (s.topT === 0.75) s.topT = 0.8125; });
  const Wd = W.SBDWeldsUI.build({ P, g: 0 }); assert.ok(!Wd.err, Wd.err); const fw = Wd.R.fw.find(r => r.tF && r.tF.topT === 0.8125);
  assert.ok(fw, 'a row with the ordered plates'); near(fw.topT, 0.75, 1e-12, 'net top flange'); assert.equal(fw.wminT, 0.3125);
  const A0 = W.SBDAutoDesign.settings(mk(null)).lim, A1 = W.SBDAutoDesign.settings(mk('auto')).lim;
  assert.deepEqual([A0.wsT, A0.wsB, A0.wsW], [0, 0, 0]); assert.deepEqual([A1.wsT, A1.wsB, A1.wsW], [0.0625, 0.125, 0.0625]); assert.equal(A1.twMin, 0.4375);
});

test('UWS: Report: the assumption note, the net-plate steps and the plates label', () => {
  const B = W.SBDReportData.compute(mk('auto'), 0, { src: 'analysis' }), txt = W.SharedReport.text(W.SharedReport.build(W.SBDReportBuild.model(B, { detail: 'gov' })));
  assert.ok(B.sec.ws && B.sec.cards.every(c => c.wsSt && c.wsSt.length === 3));
  assert.match(txt, /Uncoated weathering steel \(RIDOT BDM[^)]*\): the sacrificial thickness/); assert.match(txt, /web 0\.5625 − 0\.0625 = 0\.5000 in/);
  const B0 = W.SBDReportData.compute(mk(null), 0, { src: 'analysis' }), t0 = W.SharedReport.text(W.SharedReport.build(W.SBDReportBuild.model(B0, { detail: 'gov' })));
  assert.doesNotMatch(t0.split('\n').filter(l => !/Coating mismatch/.test(l)).join('\n'), /Uncoated weathering steel/);   // WSCHK (2026-12-16): RIDOT, 50W, coated: the mismatch warning names the setting
  assert.match(t0, /Coating mismatch: Uncoated weathering steel is No \(coated\)/);
});

test('UWS: deflections (dead-load stages, camber, LL deflection) on the net plates; moments, shears and reactions as ordered', () => {
  const R0 = W.SBDAnalysis.analyzeGirder(mk(null), 0), R1 = W.SBDAnalysis.analyzeGirder(mk('auto'), 0);
  const ok = R => !(R.errors || []).length; assert.ok(ok(R0) && ok(R1), JSON.stringify(R0.errors || R1.errors));
  ['DC1steel', 'DC1wet', 'DC2', 'DW'].forEach(k => { assert.equal(R1.st[k].M.join(), R0.st[k].M.join(), k + ' M'); assert.equal(R1.st[k].R.join(), R0.st[k].R.join(), k + ' R'); });
  assert.equal(R1.ll.Mpos.join(), R0.ll.Mpos.join(), 'LL+IM moments');
  const mx = a => Math.max(...Array.from(a, Math.abs));
  assert.ok(mx(R1.st.DC1steel.defl) > mx(R0.st.DC1steel.defl) * 1.05, 'steel-stage deflection larger');
  assert.ok(mx(R1.camber.total) > mx(R0.camber.total), 'camber larger');
  // a simple span, one prismatic segment: the steel-stage deflection scales as I_s,gross / I_s,net exactly
  const S = p => { p.spans = { lengths: [100], continuity: 'simple' }; p.xs.skews = [0, 0]; p.girders[0].segments = [{ x0: 0, x1: 100, D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125 }]; p.framing.splices = []; return p; };
  const Q0 = W.SBDAnalysis.analyzeGirder(S(mk(null)), 0), Q1 = W.SBDAnalysis.analyzeGirder(S(mk('auto')), 0);
  assert.ok(ok(Q0) && ok(Q1), JSON.stringify(Q0.errors || Q1.errors));
  const Ig = W.SBDSections.steelCore({ D: 60, tw: 0.5625, topB: 16, topT: 0.75, botB: 16, botT: 1.125 }).I, In = W.SBDSections.steelCore({ D: 60, tw: 0.5, topB: 16, topT: 0.6875, botB: 16, botT: 1 }).I;
  near(mx(Q1.st.DC1steel.defl) / mx(Q0.st.DC1steel.defl), Ig / In, 1e-6, 'Δ_net/Δ_gross = I_gross/I_net (37,472 / 33,597 = 1.1153)');
  const ld = R => mx(R.lld.spans ? R.lld.spans.map(q => q.d) : R.lld.map(q => q.d));
  assert.ok(ld(R1) > ld(R0), 'LL deflection larger');
});
