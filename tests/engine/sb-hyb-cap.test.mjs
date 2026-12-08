// Steel Bridge HYB-1 (engineer decision 2026-12-08): hybrid girders.
//   (a) The web yield strength used in every calculation is F_yw = min(F_yw,spec, 1.20 F_yf,min), F_yf,min the smaller flange F_y
//       (AASHTO LRFD 10th Ed. Art. 6.10.1.3; engine/model.js webFy / webFyOf / fywMat / capMat; worked step 'fyw.Fywu', engine/sections.js fywStep).
//   (b) The Art. 6.10.1.3 minimum web F_yw ≥ max(0.70 F_yf,max, 36 ksi) (engine/sections.js webMin, grade as specified) enters the verdict
//       (report/summary.js hybCell / overall; report/builders.js hybReq, Executive summary and Summary rows).
//   CHECK CASE 1, cap binds (the built-in bridge, flanges 50W, web HPS70W): F_yw used = min(70, 1.20(50)) = min(70, 60) = 60 ksi.
//     Segment 1, positive flexure (16 × 3/4 top, 60 × 9/16 web, 16 × 1 1/8 bottom, slab 0.85(4)(114)(8) = 3100.8 kip):
//       P_w = F_yw D t_w = 70(60)(0.5625) = 2362.5 kip before → 60(60)(0.5625) = 2025 kip after;
//       Ȳ (PNA in the top flange) = (t_c/2)[(P_w + P_t − P_s)/P_c + 1] = 0.375[(2362.5 + 900 − 3100.8)/600 + 1] = 0.476063 in before
//         → 0.375[(2025 + 900 − 3100.8)/600 + 1] = 0.265125 in after; M_p = 12206.38 kip-ft before → 11351.96 kip-ft after.
//     Shear at x = 110.01 ft (interior stiffened panel, d_o = 59.4 in, 18 × 1.5 / 18 × 2 flanges, Eq. 6.10.9.3.2-2):
//       k = 5 + 5/(59.4/60)² = 10.10152; D/t_w = 106.667; V_p = 0.58 F_yw D t_w = 1370.25 kip before → 1174.5 kip after;
//       C = 1.57/(D/t_w)² (Ek/F_yw) = 0.57747 before → 0.67371 after (V_cr = CV_p = 791.28 kip both);
//       V_n = V_p[C + 0.87(1 − C)/√(1 + (d_o/D)²)] = 1149.24 kip before → 1028.21 kip after (V_u = 396.01 kip).
//   CHECK CASE 2, cap does not bind (top 50W, bottom HPS70W, web 50W): 1.20(50) = 60 ≥ 50: F_yw used = 50 ksi, results unchanged.
//   Homogeneous (the default project, 50W): webFy returns F_yw itself; fywMat returns the same object (no change, bit for bit).
// Made-up bridges only (the app's built-in example).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/rolled.js', 'ui/sub.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js',
  'ui/splices.js', 'ui/constructibility.js', 'engine/welds.js', 'ui/welds.js', 'engine/sheets.js', 'ui/deflection.js', 'report/data.js', 'report/builders.js', 'report/summary.js'].map(E));
const W = loadShared(...FILES);
W.SBDReportData.install();
const M = W.SBDModel, SEC = W.SBDSections, SH = W.SBDShear, SM = W.SBDSummary, J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const prj = (top, bot, web) => { const P = J(M.defaultProject()); if (top) P.materials.steel = { top, bot, web }; return P; };
const stepOf = (steps, id) => steps.find(s => s.id === id);

test('HYB-1: webFy / webFyOf / fywMat / capMat (cap = 1.20 F_yf,min; the same object where it does not bind)', () => {
  assert.equal(M.FYW_CAP, 1.2);
  const a = M.webFy(50, 50, 70); assert.equal(a.Fyw, 60); assert.equal(a.FywIn, 70); assert.equal(a.FyfMin, 50); assert.equal(a.capped, true);
  const b = M.webFy(50, 70, 50); assert.equal(b.Fyw, 50); assert.equal(b.capped, false);
  const c = M.webFy(36, 36, 50); near(c.Fyw, 43.2, 1e-12, '1.2(36)'); assert.equal(c.capped, true);
  for (const f of [36, 50, 70]) { const h = M.webFy(f, f, f); assert.equal(h.Fyw, f); assert.equal(h.capped, false); }
  assert.equal(M.webFy(70, 50, 70).Fyw, 60, 'the lower-strength flange governs');
  const mat = { Fyt: 50, Fyb: 50, Fyw: 50, Fyr: 60, fc: 4 };
  assert.equal(M.fywMat(prj(), mat), mat, 'homogeneous: the same object');
  assert.equal(M.fywMat(prj('50W', 'HPS70W', '50W'), mat), mat, 'cap does not bind: the same object');
  const mc = M.fywMat(prj('50W', '50W', 'HPS70W'), { ...mat, Fyw: 70 }); assert.equal(mc.Fyw, 60); assert.equal(mc.fyw.FywIn, 70); assert.equal(mc.fyw.gw, 'HPS70W');
  const m0 = { Fyt: 50, Fyb: 50, Fyw: 50 }; assert.equal(M.capMat(m0), m0); assert.equal(M.capMat({ Fyt: 50, Fyb: 50, Fyw: 70 }).Fyw, 60);
  assert.equal(SEC.fywStep(null), null); assert.equal(SEC.fywStep(M.webFy(50, 70, 50)), null);
  const st = SEC.fywStep(a); assert.equal(st.id, 'Fywu'); assert.equal(st.value, 60); assert.equal(st.sub, '\\min(70.00, 1.20(50.00))'); assert.match(st.ref, /10th Ed\. Art\. 6\.10\.1\.3/);
});

test('HYB-1: shear by Art. 6.10.9 with the capped F_yw (check case 1, x = 110.01 ft, Eq. 6.10.9.3.2-2), hand check', () => {
  const flgA = 18 * 1.5 + 18 * 2, b = SH.webShear(60, 0.5625, 70, 59.4, flgA, false), a = SH.webShear(60, 0.5625, 60, 59.4, flgA, false);
  near(b.k, 10.10152, 1e-5, 'k'); near(b.Vp, 1370.25, 1e-9, 'V_p before'); near(b.C, 0.57747, 1e-5, 'C before'); near(b.Vn, 1149.23671, 1e-4, 'V_n before');
  near(a.Vp, 1174.5, 1e-9, 'V_p after'); near(a.C, 0.67371, 1e-5, 'C after'); near(a.Vn, 1028.21105, 1e-4, 'V_n after'); near(a.Vcr, b.Vcr, 1e-9, 'V_cr = CV_p unchanged (C ∝ 1/F_yw)');
  near(a.Vn, 1174.5 * (0.673706 + 0.87 * (1 - 0.673706) / Math.sqrt(1 + (59.4 / 60) ** 2)), 0.05, 'V_n hand');
});

test('HYB-1: the bridge, flanges 50W and web HPS70W (cap binds): section cards, plastic moment, shear stations', () => {
  const B = W.SBDReportData.compute(prj('50W', '50W', 'HPS70W'), 0, { want: { sec: true, shear: true } });
  const c = B.sec.cards[0].c, s = c.steps;
  assert.equal(stepOf(s, 'fyw.Fywu').value, 60); assert.equal(s[0].id, 'fyw.Fywu', 'the cap is the card\'s first step');
  assert.equal(stepOf(s, 'pl.pos.Pw').value, 2025); assert.equal(stepOf(s, 'pl.pos.Pw').sub, '60.00(60)(0.5625)');
  near(c.pl.Yb, 0.265125, 1e-9, 'Ybar'); near(c.Mp, 11351.963915625, 1e-6, 'M_p');
  assert.ok(B.sec.cards.every(q => stepOf(q.c.steps, 'fyw.Fywu')), 'every card');
  assert.equal(B.shear.Fyw, 60);
  const st = B.shear.stations.find(q => Math.abs(q.x - 110.01) < 0.02); assert.equal(st.Fyw, 60); near(st.sh.Vp, 1174.5, 1e-9, 'V_p'); near(st.sh.Vn, 1028.21105, 1e-4, 'V_n');
});

test('HYB-1: unchanged where the cap does not bind (check case 2) and for a homogeneous project', () => {
  for (const P of [prj('50W', 'HPS70W', '50W'), prj()]) {
    const B = W.SBDReportData.compute(P, 0, { want: { sec: true, shear: true } }), c = B.sec.cards[0].c;
    assert.ok(!B.sec.cards.some(q => stepOf(q.c.steps, 'fyw.Fywu')), 'no cap step');
    assert.equal(stepOf(c.steps, 'pl.pos.Pw').value, 1687.5, 'P_w = 50(60)(0.5625)'); assert.equal(B.shear.Fyw, 50);
    assert.ok(!B.shear.stations.some(q => q.fyw), 'no descriptor on a station');
  }
});

test('HYB-1: the Art. 6.10.1.3 minimum web requirement in the verdict (flanges HPS70W, web 36: 36 < max(0.70(70), 36) = 49 ksi: FAIL)', () => {
  const Pf = prj('HPS70W', 'HPS70W', '36'), h = SM.hybCell(Pf);
  assert.equal(h.st, 'fail'); assert.equal(h.value, 'N.G.'); assert.equal(h.need, 49); assert.equal(h.Fyw, 36); assert.equal(h.tab, 'sec');
  const one = [{ gi: 0, label: 'G1', cells: { flexStr: { st: 'pass', r: 0.5, tab: 'flex' } } }];
  const ov = SM.overall(Pf, one); assert.equal(ov.hybIn, true); assert.equal(ov.n.fail, 1); assert.equal(ov.n.pass, 1); assert.equal(ov.verdict, 'FAIL');
  const none = SM.overall(Pf, [{ gi: 0, label: 'G1', cells: { flexStr: { st: 'notrun', tab: 'flex' } } }]); assert.equal(none.hybIn, false); assert.equal(none.verdict, '—', 'never the verdict alone');
  const ok = SM.overall(prj('50W', '50W', 'HPS70W'), one); assert.equal(ok.hyb.st, 'pass'); assert.equal(ok.n.pass, 2); assert.equal(ok.verdict, 'PASS', '70 ≥ max(0.70(50), 36) = 36: OK (grade as specified)');
  const homog = SM.overall(prj(), one); assert.equal('hyb' in homog, false); assert.equal(homog.n.pass, 1); assert.equal(SM.hybCell(prj()), null);
  const wm = SEC.webMin({ Fyt: 70, Fyb: 70, Fyw: 36 }); assert.equal(wm.ok, false); assert.equal(wm.Fmax, 70);
  // the requirement uses the grade as specified, not the capped F_yw
  assert.equal(SEC.webMin({ Fyt: 50, Fyb: 50, Fyw: 60, FywIn: 70 }).Fyw, 70);
});
