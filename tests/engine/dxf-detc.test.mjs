// DETC (2026-11-10): the detail drawings and plans of apps/steel-bridge moved to the option C screen style (ui/gfxdet.js); their Download DXF must stay the CAD
// drawing it was, byte for byte. This test builds every CAD drawing of the families (c) details and (d) plans for the built-in project (interior and exterior
// girder, X / K frames) and two hand-off payloads, and compares the SHA-256 of each DXF text with tests/baselines/dxf-detc.json, recorded on origin/main
// before the change (RECORD_DXF=1 node tests/engine/run.mjs dxf-detc, run on main, writes it). Graphics: #6 Flexure LTB sketch (every location row),
// #8 overhang bracket, #10 transverse stiffener (every row), #11 bearing stiffener (every row), #14 cross-frame (X, Kb, Kt), #16 weld detail (every
// location), #17 splice strip, #18 field splice (every splice), #2 LLDF cross-section (every girder, region and case).
// The LTB sketch and the bracket are taken from the tab functions with SBDGraphics.mount recorded (the path main has); where the branch exports the
// builder (SBDGfxA.ltbGraphic, constrOhGraphic) its DXF is checked to be the same text.
// SBBDXF (2026-11-10, engineer decision): the one exception is #8 the overhang bracket. Its CAD builder read R.F.oh.a ... (absent; the inputs are R.F.oh.p),
// so its DXF only ever held an "inputs above" note; it now draws the bracket from R.F.oh.p. Only the three "|oh" baseline entries were re-recorded.
// 2026-11-19 (PR #1644, A2 haunch and SIP per segment flange width; A3 the unbraced segment on the row's own side): re-recorded; 190 of 1362 entries
// change (the LTB sketches, transverse / bearing stiffener and weld details print the changed demands, L_b and C_b); every other drawing identical.
// LDRA (2026-12-02): re-recorded (filled arrowheads on the leaders and dimensions); the entity lists were diffed first: only arrowhead SOLIDs
// added and the dimensions flagged, every other entity identical (fixlog/steel-bridge.md LDRA).
// SBLTB (2026-12-08, F_yr of LTB 0.5F_yc): re-recorded; 256 entries change, all LTB sketches of the built-in project (interior 128, exterior 128:
// the F_nc–L_b curve and L_r it draws); every other drawing identical.
// SHLL-1 (2026-12-17, #2094, LLDF at the piers): re-recorded; 2 entries change, the built-in project's LTB sketches at x = 144 and 222 ft
// (pier-region rows: the positive LL+IM moment they print now takes the span's g_M); every other drawing identical.
// SBHB (2026-12-29): re-recorded; 3 entries change, the "|oh" overhang bracket drawings: h_b is drawn and dimensioned from the deck soffit, the value the
// check uses (was: from the top of the flange, labelled h_b + haunch); every other drawing identical.
// SBXDG (2026-12-30): re-recorded; 16 entries change, cross-frame drawings ("|cf|"): the printed force of the diagonals, which now take the stability bracing
// force (C6.7.4.2.2); compared line by line first, nothing else differs; every other drawing identical.
// SBSKL (2026-12-30): re-recorded; 12 entries change, the cross-frame drawings ("|cf|") of the two skewed projects: the printed governing slenderness ratio and
// the member lengths of the table, now along the skew (x 1/cos of the angle); compared line by line first, nothing else differs; every other drawing identical.
// SBSKW (2026-12-31): re-recorded; the same 12 entries change: the printed largest member forces, which now carry F_w/cos θ (compared line by line first: 2, 6
// or 10 numbers in each drawing, each × 1/cos θ for the chords; nothing else)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { test, ROOT } from './harness.mjs';
import { loadShared } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';
import { projectFromPayload, readPayload } from './an-fixture.mjs';

const W = loadShared(...FILES, E('ui/constructibility.js'), E('ui/gfxa.js'));
const M = W.SBDModel, GA = W.SBDGfxA, GB = W.SBDTabGfxB, GR = W.SBDGraphics, J = o => JSON.parse(JSON.stringify(o));
const BASE = path.join(ROOT, 'tests/baselines/dxf-detc.json');
const h = g => crypto.createHash('sha256').update(g.D.toDXF({ ltscale: 1 })).digest('hex').slice(0, 24);
const made = []; GR.mount = (el, build) => { const g = build(); made.push(g); return { select() {}, graphic: g }; };
const slot = () => ({ _h: '', set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, querySelector: () => ({ addEventListener() {}, value: '', innerHTML: '' }), querySelectorAll: () => [] });
const run = (fn, a) => { made.length = 0; fn(slot(), a); return made.slice(); };

function projects() {
  const P0 = J(M.defaultProject()); P0.framing = { ...M.defaultFraming(), splices: [82] }; delete P0.deckDesign; delete P0.deck.longBars;   // SBLB (2026-12-01): the built-in project as saved before (its deck reinforcement the former template's 6.60 / 3.20 in^2 per girder), so the pinned values stay those of before
  const P1 = J(P0); P1.girders[0].position = 'exterior';
  const out = [['built-in', P0, null], ['built-in exterior', P1, null]];
  [['gd_builtin28_AASHTO_G1.json', { nb: 5, bays: [9.5, 9.5, 9.5, 9.5], skews: [28, 28, 28, 28], spl: [82, 145, 215, 278] }], ['gd_xsA_AASHTO_G5.json', { nb: 3, bays: [11, 11], skews: [10, 30, 40, 25], spl: [100, 260] }]].forEach(([f, o]) => {
    const pl = readPayload(f), P = projectFromPayload(pl); P.xs = M.defaultXs(P); Object.assign(P.xs, { nb: o.nb, bays: o.bays, skews: o.skews });
    P.framing = { ...M.defaultFraming(), splices: o.spl }; P.stiffeners = M.defaultStiffeners(); P.crossframes = M.defaultCrossframes(); P.ownerRules = P.ownerRules || { owner: 'AASHTO', eta: { D: 'no', R: 'auto', I: 'no', eD: 1, eR: 1, eI: 1 } };
    out.push([f, P, pl]); });
  return out;
}

test('DETC: the DXF of every detail drawing and plan is unchanged from origin/main (SHA-256 of the DXF text)', () => {
  const got = {}, put = (k, g) => { assert.ok(g && g.D, k); got[k] = h(g); };
  for (const [name, P, pl] of projects()) {
    // #6 LTB sketch: every row of the Flexure tab
    const FX = W.SBDFlexureUI.build({ P, g: 0, src: pl ? 'example' : 'analysis' });
    if (!FX.err) FX.rows.forEach((r, i) => { const gs = run(GA.flexure, { P, gi: 0, R: FX, sel: i }); put(`${name}|ltb|${i}`, gs[2]); if (GA.ltbGraphic) assert.equal(GA.ltbGraphic(r).D.toDXF({ ltscale: 1 }), gs[2].D.toDXF({ ltscale: 1 }), `${name} ltb ${i}: builder = tab`); });
    // #8 overhang bracket (exterior girder)
    const CN = W.SBDConstrUI.build({ P, g: 0 }); if (!CN.err && CN.F && CN.F.oh) { const gs = run(GA.constr, { P, gi: 0, R: CN, sel: 0 }); put(`${name}|oh`, gs[1]); if (GA.ohGraphic) assert.equal(GA.ohGraphic(P, 0, CN).D.toDXF({ ltscale: 1 }), gs[1].D.toDXF({ ltscale: 1 }), `${name} oh: builder = tab`); }
    // #2 LLDF cross-section: every girder, region and case
    const LR = W.SBDUiLoads.calc(P, 0); if (!(LR.errors && LR.errors.length)) LR.regions.forEach((rg, lr) => rg.members.forEach((m, lg) => { const g0 = GA.loadsGraphic(P, LR, lg, lr, ''); put(`${name}|lldf|${lg}|${lr}|`, g0); g0.opts.forEach(([k]) => put(`${name}|lldf|${lg}|${lr}|${k}`, GA.loadsGraphic(P, LR, lg, lr, k))); }));
    // #10, #11 stiffeners
    const SR = W.SBDShearUI.build({ P, g: 0, ...(pl ? { pl } : {}) }); if (!SR.err) { (SR.TS && SR.TS.rows || []).forEach((r, i) => put(`${name}|ts|${i}`, GB.shearDetail(SR, P, { i }))); put(`${name}|ts|gov`, GB.shearDetail(SR, P, {})); SR.BS.rows.forEach((r, i) => put(`${name}|bs|${i}`, GB.shearBearing(SR, P, { i }))); }
    // #14 cross-frame: X, Kb, Kt
    ['X', 'Kb', 'Kt'].forEach(t => { const Q = J(P); Q.crossframes = Q.crossframes || M.defaultCrossframes(); Q.crossframes.type = t; const B = W.SBDFramingUI.build({ P: Q, g: 0 }); if (B && B.R && !B.err) { put(`${name}|cf|${t}`, GB.crossframe(B, Q, {})); put(`${name}|cf|${t}|dia`, GB.crossframe(B, Q, { dia: true })); } });
    // #16 weld detail: every flange-to-web weld location
    const WB = W.SBDWeldsUI.build(pl ? { P, g: 0, src: 'file', pl, plName: name } : { P, g: 0, src: 'analysis' }); if (!WB.err) { WB.R.fw.forEach(r => put(`${name}|weld|${r.i}`, GB.weldDetail(WB, P, { i: r.i }))); put(`${name}|weld|gov`, GB.weldDetail(WB, P, {})); }
    // #17, #18 field splices
    if (!pl) { const AR = W.SBDAnalysis.analyzeGirder(P, 0), Gs = W.SBDSplices.girder(P, 0, AR, { env: W.SBDSplicesUI.envOf(P) });
      Gs.list.forEach((s, i) => { put(`${name}|splice|${i}`, GB.splice(s, {})); [0, -1].forEach(sel => put(`${name}|strip|${sel}|${i}`, GB.spliceStrip(Gs.list, P, { sel: sel < 0 ? undefined : i }))); put(`${name}|strip|narrow|${i}`, GB.spliceStrip(Gs.list, P, { sel: i, narrow: true })); }); }
  }
  const n = Object.keys(got).length; assert.ok(n > 150, 'cases ' + n);
  if (process.env.RECORD_DXF) { fs.writeFileSync(BASE, JSON.stringify(got, null, 0).replace(/,"/g, ',\n"') + '\n'); console.log(`       recorded ${n} DXF hashes in ${path.relative(ROOT, BASE)}`); return; }
  const want = JSON.parse(fs.readFileSync(BASE, 'utf8')), diff = Object.keys(want).filter(k => want[k] !== got[k]), miss = Object.keys(want).filter(k => !(k in got));
  assert.deepEqual(miss, [], 'cases not built'); assert.deepEqual(diff, [], 'DXF changed'); console.log(`       ${n} DXF texts identical to origin/main`);
});

test('SBBDXF: the overhang bracket DXF draws the bracket from the inputs R.F.oh.p (not the "inputs above" note)', () => {
  for (const [name, P] of projects()) {
    const CN = W.SBDConstrUI.build({ P, g: 0 }); if (CN.err || !CN.F || !CN.F.oh) continue;
    const p = CN.F.oh.p, t = GA.ohGraphic(P, 0, CN).D.toDXF({ ltscale: 1 }), ys = +P.deck.haunch || 0;
    assert.ok(!/INPUTS ABOVE/.test(t), `${name}: no note`);
    [`a = ${(+p.a).toFixed(1)} IN`, `h_b = ${(+p.hb).toFixed(1)} IN`, `w_OH = ${(+p.wOH).toFixed(1)} IN`, `t_OH = ${(+p.tOH).toFixed(1)} IN`, `GAMMA_DC ${(+p.gam.dc).toFixed(2)}`, `FINISHING MACHINE ${(+p.Pfm).toFixed(1)} KIP`]
      .forEach(s => assert.ok(t.includes(s), `${name}: ${s}`));
    ['GRDR', 'DECK', 'BRACKET', 'LOAD', 'DIMS'].forEach(l => assert.ok(new RegExp(`\\n *8\\r?\\n[A-Z]*-?${l}\\r?\\n`).test(t), `${name}: entities on layer ${l}`));
  }
});
