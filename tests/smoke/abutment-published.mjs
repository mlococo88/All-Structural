#!/usr/bin/env node
// Abutment calculator: computeAll() checked against a published worked example (verification run 2026-12-08, pending item "Verification
// against published worked examples"). Headless Chromium, file://. Source (local copy; cited, numbers only, no text copied):
//   FHWA-NHI-04-041, "LRFD Design Example for Steel Girder Superstructure Bridge" (Dec. 2003; AASHTO LRFD 2nd Ed. with interims through 2002),
//   Design Step 7, abutment and wingwall (www.fhwa.dot.gov/bridge/lrfd/us_ds7.cfm, printed 2014, 128 pp.): Steps 7.3, 7.4 (pp. 5-7),
//   7.6 earth loads (pp. 17-24) and 7.7 abutment stem Strength I (pp. 33-35).
// Abutment rebuilt here: full-height cantilever, backwall 7 ft x 1'-3", stem 15 ft x 3'-6", footing 10'-3" x 2'-6" (toe 2'-9", heel 4'-0"),
//   length 46.875 ft, backfill 22 ft over the heel, gamma_s 0.120 kcf, k_a = 0.30 (given by the example; entered as Rankine phi = 32.573°,
//   tan^2(45 - phi/2) = 0.300), level backfill, no water, h_eq table 4 / 3 / 2 ft at 5 / 10 / 20 ft (2nd Ed. Table 3.11.6.4-1 = the 10th Ed.
//   abutment table), bearing 7 1/2 in from the stem front face (1.13 ft in front of the stem centroid), no approach slab.
// Compared (published -> app, by hand):
//   Self-weight per ft: stem 15 x 3.5 x 0.150 = 7.88 kip/ft; footing 10.25 x 2.5 x 0.150 = 3.84 kip/ft; earth on the heel 22 x 4 x 0.120 = 10.56
//   kip/ft (match). (Backwall 1.71 kip/ft not compared: the example's backwall has a corbel and a stepped seat; the app's is a rectangle.)
//   EH (3.11.5.1): backwall base p = 0.30 x 0.120 x 7 = 0.252 ksf, R = 0.882 kip/ft (pub 0.25 / 0.88); stem base (z = 22 ft) p = 0.792 ksf, R = 8.712
//   kip/ft at 22/3 = 7.33 ft (pub 0.79 / 8.71 / 7.33); bottom of footing (24.5 ft) R = 0.5 x 0.30 x 0.120 x 24.5^2 = 10.80 kip/ft (pub 10.80).
//   LS (3.11.6.4): backwall h_eq = 3.6 ft (interpolated, 7 ft), dp = 0.130 ksf, R = 0.907 kip/ft (pub 3.6 / 0.130 / 0.91); stem h_eq = 2 ft,
//   dp = 0.072 ksf, R = 0.072 x 22 = 1.584 kip/ft at 11 ft (pub 2 / 0.072 / 1.58 / 11.00).
//   Strength I stem base, the earth terms (gamma_EH 1.50 and gamma_LS 1.75, same in the 10th Ed.): V = 1.50 x 8.712 + 1.75 x 1.584 = 15.84 kip/ft;
//   M = 1.50 x 63.89 + 1.75 x 17.42 = 126.32 kip-ft/ft (the example's terms 1.50 x 8.71 x 7.33 + 1.75 x 1.58 x 11.00 = 126.19; match).
// Not compared, with the reason: the example's other stem terms (DC / DW / LL at the bearing, 1.13 ft eccentric, as per-ft loads from its
//   girder software, and TU 0.39 kip/ft with gamma_TU 0.50) because the app builds them from per-girder reactions and the pad shear stiffness
//   (and the 10th Ed. gamma_TU for force effects is 1.00 in this app, decision TUCR); the pile foundation forces (the example's Design Step P);
//   wind (2nd Ed. base pressures).
//   node tests/smoke/abutment-published.mjs
import assert from 'assert/strict';
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0;
const ok = async (m, f) => { try { await f(); console.log('  ok   ' + m); } catch (e) { fails++; console.log('  FAIL ' + m + ': ' + String(e.message).slice(0, 400)); } };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b} (tol ${t})`);

const { b, p, errs } = await openPage(path.join(REPO, 'abutment_calculator.html'));
try {
  await p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 });
  const R = await p.evaluate(() => {
    S = defaultState(); const g = S.geom;
    Object.assign(g, { hbw: 7, tbw: 1.25, bwOff: 0, shD: 0, hstem: 15, tst: 3.5, tsb: 3.5, brgFront: 7.5 / 12, Ltoe: 2.75, Lheel: 4.0, tf: 2.5, Lab: 46.875, Lftg: 46.875,
      soilH: 22, beta: 0, hw: 0, hwFr: null });
    const phi = 90 - 2 * Math.atan(Math.sqrt(0.3)) * 180 / Math.PI;
    Object.assign(S.soil, { method: 'rankine', gamma: 0.120, phi, heq5: 4, heq10: 3, heq20: 2, esQ: 0, Kmode: 'active' });
    S.mat.gc = 0.150; S.apSlab.on = false; S.piles.enabled = false;
    migrate(); const R = computeAll();
    const st = R.stemRecs.find(r => r.ls === 'Strength I');
    return { ka: R.ka, phi, EV: R.EV.W, EH: R.EH, LS: R.LS, geo: R.geo, parts: R.parts.map(x => ({ n: x.name || x.lbl || x.id, W: x.W, x: x.x })), bw: R.bwDem, stem: R.stemDem,
      st: st && { MEH: st.MEH, VEH: st.VEH, MLS: st.MLS, VLS: st.VLS, gEH: st.gEH, gLL: st.gLL, heqL: st.heqL, HsL: st.HsL } };
  });
  const Lab = 46.875;
  await ok('k_a = 0.300 (Rankine, phi 32.573°); bearing 1.13 ft in front of the stem centroid', () => {
    near(R.ka, 0.3, 1e-9, 'k_a'); near(R.geo.eBrg, 1.75 - 7.5 / 12, 1e-9, 'e_brg'); near(R.geo.eBrg, 1.13, 0.005, 'e_brg (pub 1.13)'); });
  await ok('self-weight: stem 7.88, footing 3.84 kip/ft; earth on the heel 10.56 kip/ft', () => {
    const w = re => R.parts.filter(x => re.test(String(x.n))).reduce((a, x) => a + x.W, 0) / Lab;
    assert.ok(!R.parts.some(x => /batter/i.test(x.n)), 'no batter'); near(w(/^Stem — rectangular/), 7.875, 1e-6, 'stem (pub 7.88)'); near(w(/^Footing/), 3.84375, 1e-6, 'footing (pub 3.84)'); near(R.EV / Lab, 10.56, 1e-6, 'earth on the heel (pub 10.56)'); });
  await ok('EH: backwall 0.252 ksf / 0.882 kip/ft; stem base 0.792 ksf / 8.712 kip/ft at 7.33 ft; bottom of footing 10.80 kip/ft', () => {
    near(R.bw.Vbw_EH, 0.5 * 0.3 * 0.12 * 49, 1e-9, 'backwall'); near(R.bw.Vbw_EH, 0.88, 0.005, 'backwall (pub 0.88)');
    near(R.stem.Vst_EH, 8.712, 1e-9, 'stem base V (pub 8.71)'); near(R.stem.Mst_EH / R.stem.Vst_EH, 22 / 3, 1e-9, 'arm (pub 7.33)');
    near(R.EH.PaSum, 0.5 * 0.3 * 0.12 * 24.5 ** 2, 1e-9, 'bottom of footing'); near(R.EH.PaSum, 10.80, 0.005, 'bottom of footing (pub 10.80)'); near(R.EH.zEH, 24.5 / 3, 1e-9, 'arm H/3'); });
  await ok('LS: backwall h_eq 3.6 ft, 0.130 ksf, 0.907 kip/ft; stem h_eq 2 ft, 0.072 ksf, 1.584 kip/ft at 11 ft', () => {
    near(R.bw.heqBW, 3.6, 1e-9, 'h_eq backwall (pub 3.6)'); near(R.bw.Vbw_LS, 0.3 * 0.12 * 3.6 * 7, 1e-9, 'backwall LS'); near(R.bw.Vbw_LS, 0.91, 0.005, 'backwall LS (pub 0.91)');
    near(R.stem.heqS, 2, 1e-9, 'h_eq stem (pub 2)'); near(R.stem.Vst_LS, 1.584, 1e-9, 'stem LS (pub 1.58)'); near(R.stem.Mst_LS / R.stem.Vst_LS, 11, 1e-9, 'arm (pub 11.00)');
    near(R.LS.pLS, 0.072, 1e-9, 'Δp at the footing (h_eq 2 ft at H = 24.5 ft)'); });
  await ok('Strength I stem base, earth terms: γ_EH 1.50, γ_LS 1.75; V 15.84 kip/ft, M 126.32 kip-ft/ft (pub terms 126.19)', () => {
    near(R.st.gEH, 1.5, 0, 'γ_EH'); near(R.st.gLL, 1.75, 0, 'γ_LS'); near(R.st.MEH, 0.3 * 0.12 * 22 ** 3 / 6, 1e-9, 'M_EH'); near(R.st.MLS, 0.3 * 0.12 * 2 * 22 * 22 / 2, 1e-9, 'M_LS');
    const V = 1.5 * R.st.VEH + 1.75 * R.st.VLS, M = 1.5 * R.st.MEH + 1.75 * R.st.MLS;
    near(V, 15.84, 0.005, 'V (pub 1.50 x 8.71 + 1.75 x 1.58 = 15.83)'); near(M, 126.19, 0.2, 'M (pub terms 95.77 + 30.42)'); });
  await ok('0 console errors', () => assert.deepEqual(errs, []));
} finally { await b.close(); }
if (fails) { console.log(`${fails} failure(s)`); process.exit(1); }
console.log('all passed');
