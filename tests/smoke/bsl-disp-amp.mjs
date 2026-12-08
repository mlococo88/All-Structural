#!/usr/bin/env node
// Bridge Substructure Loading (SubLoads): displacement amplification of AASHTO LRFD 10th Ed. Art. 4.7.4.5 (SLRD, engineer decision
// 2026-12-08; display only, no force changes). Δ = R_d Δ_e; R_d = (1 − 1/R) T*/T + 1/R for T < T*, else 1.0; T* = 1.25 T_S;
// T_S = S_D1 / S_DS with S_DS = 0.90 × the largest entered S_a; Δ_e = |F_e| / k_p (elastic force at the bearing line over the unit stiffness).
// Check case (fixlog SLRD, by hand):
//   T = 0.40 s, T_S = 0.60 s, R = 3.5, Δ_e = 1.20 in → T* = 1.25 × 0.60 = 0.75 s; T < T*:
//   R_d = (1 − 1/3.5)(0.75/0.40) + 1/3.5 = 0.714286 × 1.875 + 0.285714 = 1.625; Δ = 1.625 × 1.20 = 1.95 in
//   T = 1.00 s ≥ T* → R_d = 1.0, Δ = 1.20 in; T = T* = 0.75 s → R_d = 1.0 (the "T < T*" branch is strict)
// Project case (tests/projects/bsl/abut_coulomb.json, site class D table, S_D1 = 0.120, max S_a = 0.350): S_DS = 0.315,
//   T_S = 0.381 s, T* = 0.476 s; Pier 2 (hammerhead, R = 3.0) transverse T_m = 0.230 s → R_d = 1.713, Δ_e = 0.118 in, Δ = 0.203 in;
//   longitudinal T_m = 0.615 s ≥ T* → R_d = 1.0. Every load and combination is unchanged (the forces of phase5 before and after
//   rendering the card), the card is on the Seismic tab and in the Report, abutments show no displacement, and an expansion-joint
//   pier (rect_indiv, the same S_a table) adds its two rows; 0 console errors.
//   node tests/smoke/bsl-disp-amp.mjs
import assert from 'assert/strict';
import fs from 'fs';
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const FILE = process.env.BSL_FILE || path.join(REPO, 'Bridge Substructure Loading.html');
const PDIR = path.join(REPO, 'tests', 'projects', 'bsl');
let fails = 0;
const ok = async (m, f) => { try { await f(); console.log('  ok   ' + m); } catch (e) { fails++; console.log('  FAIL ' + m + ': ' + String(e.message).slice(0, 400)); } };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);

const { b, p, errs } = await openPage(FILE);
try {
  await p.waitForFunction(() => typeof MODEL !== 'undefined' && MODEL && MODEL.G); await p.waitForTimeout(800);
  await ok('eqRd: the hand check case (T 0.40 s, T_S 0.60 s, R 3.5 → T* 0.75 s, R_d 1.625; Δ_e 1.20 in → Δ 1.95 in)', async () => {
    const r = await p.evaluate(() => [eqRd(0.40, 0.60, 3.5), eqRd(1.00, 0.60, 3.5), eqRd(0.75, 0.60, 3.5), eqRd(0, 0.60, 3.5)]);
    near(r[0].Tst, 0.75, 1e-12, 'T*'); near(r[0].Rd, 1.625, 1e-12, 'R_d'); assert.equal(r[0].amp, true); near(r[0].Rd * 1.20, 1.95, 1e-12, 'Δ');
    assert.equal(r[1].Rd, 1); assert.equal(r[1].amp, false); assert.equal(r[2].Rd, 1, 'T = T*: R_d = 1.0'); assert.ok(Number.isNaN(r[3].Rd), 'T = 0: not applicable');
  });
  const open = async name => { const j = fs.readFileSync(path.join(PDIR, name + '.json'), 'utf8'); await p.evaluate(j => openProject(JSON.parse(j), 'x.json'), j); await p.waitForTimeout(800); };
  await open('abut_coulomb');
  const A = await p.evaluate(async () => {
    const snap = () => JSON.stringify(P.units.map((u, k) => { const r = phase5(k); return r.EQ; }));
    const before = snap(), cb = JSON.stringify(P.units.map((u, k) => combine(k).EEI || null));
    const SM = phase5(2).SM, a = eqAmp(SM, 2), ab = eqAmp(SM, 0);
    const txt = {}; for (const k of [0, 2]) { P.ui.sel = k; showTab('eq'); await new Promise(z => setTimeout(z, 150)); txt[k] = document.getElementById('tab-eq').innerText; }
    MODEL.cache5 = null; MODEL.seis = null;
    const after = snap(), ca = JSON.stringify(P.units.map((u, k) => combine(k).EEI || null));
    return { a: { SDS: a.SDS, TS: a.TS, Tst: a.Tst, rows: a.rows.map(x => ({ dir: x.dir, T: x.T, R: x.R, Rd: x.Rd, Fe: x.Fe, kp: x.kp.k, De: x.De, D: x.D })) }, abRows: ab.rows.length, abut: ab.abut,
      SD1: SM.site.SD1, saMax: Math.max(...SM.site.sa), seg: SM.segs[0], same: before === after, sameC: cb === ca, txt };
  });
  await ok('abut_coulomb: S_DS = 0.90 × 0.350 = 0.315, T_S = S_D1/S_DS = 0.381 s, T* = 0.476 s', async () => {
    near(A.saMax, 0.35, 1e-12, 'max S_a'); near(A.a.SDS, 0.315, 1e-12, 'S_DS'); near(A.a.TS, A.SD1 / 0.315, 1e-12, 'T_S'); near(A.a.TS, 0.381, 0.0005, 'T_S');
    near(A.a.Tst, 1.25 * A.a.TS, 1e-12, 'T*'); near(A.a.Tst, 0.476, 0.0005, 'T*');
  });
  await ok('Pier 2 (R = 3.0): transverse T_m 0.230 s < T* → R_d 1.713, Δ_e 0.118 in, Δ 0.203 in; longitudinal T_m 0.615 s ≥ T* → R_d 1.0', async () => {
    const L = A.a.rows.find(x => x.dir === 'L'), T = A.a.rows.find(x => x.dir === 'T');
    assert.equal(A.a.rows.length, 2); assert.equal(T.R, 3); near(T.T, A.seg.TT, 1e-12, 'T = segment T_m'); near(T.T, 0.230, 0.0005, 'T');
    near(T.Rd, (1 - 1 / 3) * A.a.Tst / T.T + 1 / 3, 1e-12, 'R_d formula'); near(T.Rd, 1.713, 0.0005, 'R_d');
    near(T.De, T.Fe / T.kp * 12, 1e-12, 'Δ_e = F_e/k_p'); near(T.De, 0.118, 0.0005, 'Δ_e'); near(T.D, T.Rd * T.De, 1e-12, 'Δ'); near(T.D, 0.203, 0.0005, 'Δ');
    near(L.T, A.seg.TL, 1e-12, 'T_L'); near(L.T, 0.615, 0.0005, 'T_L'); assert.equal(L.Rd, 1); near(L.D, L.De, 1e-12, 'Δ = Δ_e');
  });
  await ok('no force changes: phase5 EQ vectors and Extreme Event I combinations identical before and after the card', async () => { assert.ok(A.same, 'EQ'); assert.ok(A.sameC, 'EEI'); });
  await ok('Seismic tab: the card with the worked steps and the §6 note; abutment: no displacement', async () => {
    assert.match(A.txt[2], /Displacement amplification \(4\.7\.4\.5\)/);
    assert.match(A.txt[2], /SDS = 0\.90 max\(Sa\) = 0\.90 × 0\.350 \(T = 0\.01 s\) = 0\.315/);
    assert.match(A.txt[2], /T\* = 1\.25 TS = 1\.25 × 0\.381 = 0\.476 s/);
    assert.match(A.txt[2], /Rd = \(1 − 1\/R\) T\*\/T \+ 1\/R = \(1 − 1\/3\.00\) × 0\.476 \/ 0\.230 \+ 1\/3\.00 = 1\.713/);
    assert.match(A.txt[2], /Δ = Rd Δe = 1\.713 × 0\.118 = 0\.203 in/);
    assert.match(A.txt[2], /Not checked here: the P-Δ limit of 4\.7\.4\.5/); assert.match(A.txt[2], /no force, combination or hand-off of this app changes/);
    assert.equal(A.abut, true); assert.equal(A.abRows, 0); assert.match(A.txt[0], /Abut\. 1 is an abutment: 4\.7\.4\.5 applies to the displacement of a column or pier/);
  });
  await ok('Report: the card in the unit chapter with its steps and section links', async () => {
    await p.evaluate(() => showTab('report')); for (let i = 0; i < 40 && !(await p.evaluate(() => !!(window.SLR && SLR.doc))); i++) await p.waitForTimeout(250); await p.waitForTimeout(500);
    const t = await p.evaluate(() => SharedReport.text(SLR.doc)); const i = t.indexOf('Pier 2: Hammerhead (tab chapters)'), j = t.indexOf('Seismic: Displacement amplification (4.7.4.5)', i);
    assert.ok(i >= 0 && j > i, 'card in the Pier 2 chapter'); const s = t.slice(j, j + 3000);
    assert.match(s, /Δ = R_d Δ_e = 1\.713 × 0\.118 = 0\.203 in/); assert.match(s, /uniform load method card, §\d+\.\d+/); assert.match(s, /Force distribution, §\d+\.\d+/);
    await p.evaluate(() => showTab('summary'));
  });
  await open('rect_indiv');
  const J = await p.evaluate(async q => { P.br.eqSa = q.eqSa; P.br.eqSiteClass = q.eqSiteClass; recompute(); const k = P.units.findIndex((u, i) => MODEL.G.sup[i].joint);
    P.ui.sel = k; showTab('eq'); await new Promise(z => setTimeout(z, 150)); const a = eqAmp(phase5(k).SM, k);
    return { k, rows: a.rows.map(x => ({ dir: x.dir, si: x.si, D: x.D })), txt: document.getElementById('tab-eq').innerText }; }, JSON.parse(fs.readFileSync(path.join(PDIR, 'abut_coulomb.json'), 'utf8')).br);
  await ok('expansion-joint pier: one line per row and direction, the two rows added', async () => {
    assert.ok(J.k > 0); ['L', 'T'].forEach(d => { const xs = J.rows.filter(x => x.dir === d); assert.equal(xs.length, 2); assert.notEqual(xs[0].si, xs[1].si); });
    const tot = J.rows.filter(x => x.dir === 'T').reduce((a, x) => a + x.D, 0);
    assert.match(J.txt, /Transverse, both rows on the pier: Δ = ΣRd Δe = [\d.]+ \+ [\d.]+ = ([\d.]+) in/); near(+J.txt.match(/Transverse, both rows on the pier: Δ = ΣRd Δe = [\d.]+ \+ [\d.]+ = ([\d.]+) in/)[1], tot, 0.0005, 'sum');
  });
  await ok('0 console errors', () => assert.deepEqual(errs, []));
} finally { await b.close(); }
if (fails) { console.log(`${fails} failure(s)`); process.exit(1); }
console.log('all passed');
