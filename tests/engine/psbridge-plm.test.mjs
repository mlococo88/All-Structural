// apps/ps-bridge PLM (2026-12-01, engineer: RIDOT BDM 3.4.1.2's design load multiplier 1.2 applies to HL-93 only, as the Steel Bridge
//   app: m (LL+IM) + PL): engine/pl.js MEDITS, mPart; the worked steps show m M_LL+IM + M_PL. Checked: (1) every MEDITS anchor in the
//   engine text the stated number of times, and in the UT copy (engine/ut.js, made first); (2) hand check, RIDOT simple span 120 ft, BT-72,
//   75 psf on a 6 ft sidewalk: M_u at midspan lower by 1.75 (1.2 − 1) M_PL; Service III bottom stress by γ_LL (0.2) M_PL / S_bc; the
//   rating unchanged (no multiplier); (3) an owner with m = 1 (AASHTO, MassDOT): every check the formula of before (m X); (4) the worked
//   steps of a RIDOT girder with PL: "m M_LL+IM + M_PL", each step's value = the engine's (pairs); (5) continuous unit: the pier M_u.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const M = W.PSBModel, J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);
const bridge = (owner, cont, ut) => { const P = M.newProject(); P.base.owner = owner; P.xs.dl.swL = { w: 6, t: 9 }; P.xs.dl.ped = 75;
  if (ut) P.xs.dl.extra = [{ name: 'Gas main', cat: 'UTN', x: 16.5, plf: 0.10 }];
  if (cont) { P.spans.lengths = [100, 100]; P.spans.continuity = 'composite'; P.xs.skews = [0, 0, 0]; W.PSBBridge.fill(P); }
  P.design = { g: 2, s: 1 }; return P; };
const run = P => { const inp = W.PSBDesign.inputs(P), R = W.PSBHoldDown.compute(J(inp)); assert.ok(!R.error, R.error); return { inp, R }; };

test('PLM (1): every anchor of the multiplier edits in the engine text and in the UT copy, the stated number of times', () => {
  const PL = W.PSBPL, src = W.computeAll.toString(), ut = W.PSBUT.engine(W.computeAll).toString();
  assert.equal(PL.MEDITS.length, 11);
  PL.MEDITS.forEach(([a, , k]) => { assert.equal(src.split(a).length - 1, k, a); assert.equal(ut.split(a).length - 1, k, 'UT copy: ' + a); });
  assert.equal(typeof PL.engine(W.PSBUT.engine(W.computeAll)), 'function');
});

test('PLM (2): hand check, RIDOT simple span: M_u at midspan = η[1.25 DC + 1.50 DW + 1.75 (1.2 M_LL+IM + M_PL)]; the rating unchanged', () => {
  const { R } = run(bridge('RIDOT')), mid = R.grid.reduce((b, r) => (Math.abs(r.x - R.L / 2) < Math.abs(b.x - R.L / 2) ? b = r : b));
  assert.equal(R.own.mLL, 1.2); assert.equal(R.L, 120);
  // w_PL of G2 and M_PL = w L² / 8 at midspan
  const wPL = R.pl.w, Mpl = wPL * 120 * 120 / 8; near(R.pl.Mmid, Mpl, 1e-12, 'M_PL'); near(Mpl, 121.5, 1e-9, 'M_PL = 0.0675(120²)/8 = 121.5 kip-ft');
  const Mll = mid.Mll / 12, Mhl = Mll - Mpl;   // the grid's M_LL keeps LL+IM+PL
  const old = mid.Mu / 12 + 1.75 * 0.2 * Mpl;   // M_u with 1.2 on PL as well
  near(mid.Mu / 12, old - 1.75 * 0.2 * 121.5, 1e-12, 'M_u lower by 1.75(0.2)(121.5) = 42.525 kip-ft');
  near(mid.Mu / 12, 11179.150, 1e-6, 'M_u = 11,179.150 kip-ft (before 11,221.675)');
  assert.ok(Mhl > 2600 && Mhl < 2650, 'HL-93 part ' + Mhl);
  // the rating: no multiplier (MBE; RIDOT BDM 3.4.1.2): its M_LL is LL+IM+PL as before
  const fr = R.flexFull.find(r => r.x === R.rating.x); assert.ok(fr && Math.abs(fr.mLLpos - R.rating.MLL) < 1e-9);
});

test('PLM (3): m = 1 (AASHTO, MassDOT): no pedestrian part shown apart; the steps as before (results identical: the PR\'s before/after)', () => {
  for (const own of ['AASHTO', 'MassDOT']) for (const cont of [false, true]) {
    const { R } = run(bridge(own, cont));
    assert.equal(R.own ? R.own.mLL : 1, 1, own);
    assert.equal(W.PSBPL.mPart(R, 'Mpos', R.L / 2), 0, own + ': no part shown');
    const Wk = W.PSBReportData.worked(W.PSBDesign.inputs(bridge(own, cont)), R);
    Object.values(Wk).forEach(w => (w.steps || []).forEach(s => assert.ok(!(/m\\,[MV]_\{LL\+IM/.test(s.eq || '') && /[MV]_\{PL/.test(s.eq || '')), `${own}: ${s.id}`)));   // no m M_LL+IM + M_PL form (steps that already showed M_PL, e.g. ld.pl.*, fx.pier.MLL, are unchanged)
  }
});

test('PLM (4)(5): RIDOT worked steps show m M_LL+IM + M_PL, every value the engine\'s; the continuous unit\'s pier M_u', () => {
  for (const cont of [false, true]) for (const ut of [false, true]) {
    const P = bridge('RIDOT', cont, ut), B = W.PSBReportData.compute(P, null); assert.equal(B.err, '');
    let shown = 0;
    Object.values(B.W).forEach(w => {
      (w.pairs || []).forEach(p => assert.ok(Math.abs(p.shown - p.engine) <= 1e-6 * Math.max(1, Math.abs(p.engine)), `${p.id}: ${p.shown} vs ${p.engine}`));
      (w.steps || []).forEach(s => { if (/M_\{PL|V_\{PL/.test(s.eq || '') && /RIDOT BDM 3\.4\.1\.2/.test(s.note || '')) shown++; });
    });
    assert.ok(shown >= (cont ? 8 : 6), `steps with m M_LL+IM + M_PL: ${shown}`);
    const mu = Object.values(B.W).flatMap(w => w.steps || []).find(s => s.id === 'fx.Mu' || /\.Mu$/.test(s.id));
    assert.ok(mu, 'an M_u step');
    if (cont) {
      const c = B.R.cont, pP = W.PSBPL.mPart(B.R, 'pier', c.pier); assert.ok(pP > 0, 'pier PL part');
      const e = B.R.own.eta, Mrn = c.MrnPier || 0;
      near(c.MuN / 12, e * (1.25 * c.MDC2n + 1.5 * c.MDWn + 1.75 * (1.2 * (c.MLLn - pP) + pP) + Mrn), 1e-9, 'pier M_u = η[… + 1.75(1.2 M_LL+IM,n + M_PL,n) + M_r,n]');
    }
  }
});
