// apps/ps-bridge LLSH-PIER2 (2026-12-17; fixlog/ps-bridge.md): the LLSH-PIER follow-up, to match the Steel Bridge app (engineer 2026-12-17).
//   1. The live-load reaction at an interior support (bearingLoads, engine/bearing.js llEnds) takes the shear factor at L = ½(L_1 + L_2)
//      (AASHTO LRFD 10th Ed. Table C4.6.2.2.1-1, interior reaction of a continuous span); the abutment ends keep the span's DF_V.
//      80-110-80 ft, 5 PCI BT-72 at 9 ft: hand values.
//   2. RIDOT's case 2 (BDM 3.4.1.1.1) in the pier region: its own moment factor at L_pier (= case 2's DF_M of an L_pier span, the same
//      chain), r_M,pier = DF_M,pier,2 / DF_M,pier,1 on the negative moment there and at the pier; elsewhere r_M as before.
//   3. The worked steps reproduce the values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f)));
W.BridgeBeam = W.BridgeBeam || { get: () => null }; W.BridgeXfer = W.BridgeXfer || { sharedProject: () => null };
const M = W.PSBModel, D = W.PSBDesign, BR = W.PSBBridge;
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const cell = (P, g, s) => { const c = BR.cells(P).find(z => z.g === g && z.s === s); const inp = D.cellInputs(P, c.k, g); return { inp, R: W.PSBHoldDown.compute(J(inp)) }; };
const noCont = (inp, L) => { const j = J(inp); j.L = L; if (j.cont) j.cont.on = false; return W.PSBHoldDown.compute(j); };

function psBridge(sk = 30) {   // skewed: the type (k) shear equations do not contain L; the skew correction c_V does
  const P = M.newProject(); P.xs.nb = 5; P.xs.bays = [9, 9, 9, 9]; P.xs.ohL = P.xs.ohR = 3;
  P.spans.lengths = [80, 110, 80]; P.spans.continuity = 'composite'; P.xs.skews = [sk, sk, sk, sk]; BR.syncSpans(P); BR.fill(P);
  return M.importJSON(M.exportJSON(P)).project;
}
function ridot() {
  const P = M.newProject(); P.base.owner = 'RIDOT';
  P.xs.nb = 10; P.xs.bays = Array(9).fill(35 / 9); P.xs.ohL = 2.5; P.xs.ohR = 2.5;
  P.xs.dl.barL = { bw: 1.5, w: 0.3 }; P.xs.dl.barR = { bw: 1.5, w: 0.3 };
  P.xs.dl.swL = { w: 6.5, t: 8 }; P.xs.dl.swR = { w: 6.5, t: 8 }; P.xs.dl.ped = 75; P.xs.dl.method = 'ridot';
  P.spans.lengths = [50, 70]; P.spans.continuity = 'composite'; P.xs.skews = [0, 0, 0]; BR.syncSpans(P); BR.fill(P);
  return M.importJSON(M.exportJSON(P)).project;
}

test('LLSH-PIER2 interior reaction: DF_V at L_pier = 95 ft (bearing loads); abutment ends the span DF_V', () => {
  const P = psBridge();
  for (const [s, Lspan] of [[1, 80], [2, 110]]) {
    const { inp, R } = cell(P, 3, s), E = W.PSBBearing.llEnds(inp, R), dS = R.dfv, d95 = noCont(inp, 95).dfv;
    assert.ok(R.pierDF, 'pierDF'); near(noCont(inp, Lspan).dfv, dS, 1e-12, 'span DF_V');
    R.pierDF.sides.forEach(q => near(q.dfvP, d95, 1e-12, `span ${s} ${q.side} DF_V,pier`));
    const beam = W.PBD.sgBeam(R.fe.spans, false), i0 = beam.sup[s - 1], i1 = beam.sup[s], a = beam.VLLr[i0], b = beam.VLL[i1 - 1];
    const dL = s === 1 ? dS : d95, dR = d95; assert.ok(Math.abs(d95 - dS) > 1e-4, 'the skewed DF_V depends on L');
    near(E.ends[0].maxIM, Math.round(dL * a.pos * 1000) / 1000, 1e-9, 'left maxIM'); near(E.ends[1].maxIM, Math.round(-dR * b.neg * 1000) / 1000, 1e-9, 'right maxIM');
    if (s === 2) console.log(`    G3 span 2: DF_V (L 110) ${dS.toFixed(4)} → DF_V,pier (L 95) ${d95.toFixed(4)}; left-end LL+IM reaction ${(dS * a.pos).toFixed(2)} → ${E.ends[0].maxIM.toFixed(2)} kip (per lane ${a.pos.toFixed(2)})`);
    if (s === 1) console.log(`    G3 span 1: abutment end DF_V ${dS.toFixed(4)} (unchanged), pier end ${dS.toFixed(4)} → ${d95.toFixed(4)}`);
  }
  // the span's own shears are unchanged (the shear design takes the span's DF_V)
  const { R } = cell(P, 3, 2); near(R.dfv, noCont(cell(P, 3, 2).inp, 110).dfv, 1e-12, 'span shear DF');
});

test('LLSH-PIER2 RIDOT case 2: its own pier factor at L_pier', () => {
  const P = ridot();
  let seen = 0;
  for (const [g, s] of [[1, 1], [1, 2], [2, 2]]) {
    const { inp, R } = cell(P, g, s), C = R.swCases; assert.ok(C && R.pierDF, `G${g} s${s}: two cases and pier regions`);
    const Lp = 60, q = R.pierDF.sides[0], two = noCont(inp, Lp).swCases;   // case 2's DF_M of a 60 ft span, the same chain
    near(q.Lavg, Lp, 1e-12, 'L_pier');
    const p2 = C.pierR2.find(z => z.side === q.side); assert.ok(p2, 'pierR2');
    near(p2.dfmP2, two.dfm2, 1e-12, 'DF_M,pier,2'); near(p2.dfmP1, q.dfmP, 1e-12, 'DF_M,pier,1'); near(p2.r, two.dfm2 / q.dfmP, 1e-12, 'r_M,pier');
    const pk = C.pier.find(z => z.side === q.side); assert.ok(pk, 'pier pick'); assert.equal(!!pk.rPier, Math.abs(p2.r - C.rM) > 0, 'rPier flag'); near(pk.r, p2.r, 1e-12, 'pier ratio');
    near(pk.f2, C.mL * p2.r * pk.c1 + pk.pl, 1e-9, 'case 2 at the pier');
    const xP = q.side === 'left' ? 0 : R.L, a = C.at('Mneg', xP); near(a.r, p2.r, 1e-9, 'r at the support');
    const xm = R.L / 2, b = C.at('Mneg', xm); if (W.PBD.contFE(R.fe.spans, R.fe.s).Mw(xm) > 0) near(b.r, C.rM, 1e-12, 'midspan: r_M');
    near(C.at('Mpos', xm).r, C.rM, 1e-12, 'positive moment: r_M');
    if (g === 1 && s === 2) console.log(`    RIDOT G1 span 2 (50-70 ft): DF_M,2 (L 70) ${C.dfm2.toFixed(4)}, DF_M,pier,1 (L 60) ${q.dfmP.toFixed(4)}, DF_M,pier,2 ${p2.dfmP2.toFixed(4)}; r_M ${C.rM.toFixed(4)} → r_M,pier ${p2.r.toFixed(4)}; case 2 at the pier, factored: ${(C.mL * C.rM * pk.c1 + pk.pl).toFixed(1)} → ${pk.f2.toFixed(1)} kip-ft`);
    seen++;
  }
  assert.equal(seen, 3);
});

test('LLSH-PIER2 worked steps', () => {
  const { inp, R } = cell(psBridge(), 3, 2), K = W.PSBWorked.loads(inp, R);
  for (const sd of ['l', 'r']) { const st = K.steps.find(z => z.id === `ld.pier.${sd}.dfv`); assert.ok(st, 'dfv step ' + sd); near(st.value, R.pierDF.sides.find(q => q.side[0] === sd).dfvP, 1e-12, 'dfv step'); }
  const P = ridot(), c = cell(P, 1, 2), steps = [], h = { n: (v, d) => (+v).toFixed(d), par: (v, d) => (+v).toFixed(d) };
  W.PSBRidotSW.anSteps(s => steps.push(s), c.inp, c.R, h);
  const sp = c.R.swCases.pierR2[0], id = sp.side[0];
  near(steps.find(s => s.id === 'sw.pdf.' + id).value, sp.dfmP2, 1e-12, 'pdf'); near(steps.find(s => s.id === 'sw.prM.' + id).value, sp.r, 1e-12, 'prM');
});
