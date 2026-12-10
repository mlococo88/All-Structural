// apps/ps-bridge PSFNC and DKT (2026-12-03, notes from the steel chat, #1823 and #1816): the typical section (ui/sheets.js section, the
// figure ui/xsfig.js, the 3D view ui/view3d.js geom). Display only: no computed value changes.
//   PSFNC: each extension line of a d_e dimension starts at the top of what stands at its x (barrier outline, sidewalk / curb / median
//     top, railing or fence post), else the deck top (before: always the deck top, through a barrier, sidewalk or fence). The points
//     along x, the measured value and the text are the same.
//     Hand check: a 4 ft barrier, no sidewalk, G1 at 3 ft from the left edge (overhang 3 ft): the schematic barrier outline (0, 0),
//     (48, 0), (36, 8), (21.6, 32), (0, 32) in; at G1 (x = 36 in) its top is 8 in above the deck: the extension line starts there.
//   DKT: the deck drawn at its total thickness: t_s,DL where the type enters a separate dead-load thickness larger than t_s (e.g. an
//     integral wearing course), else t_s; both labelled. Hand check: t_s = 8 in, t_s,DL = 8.5 in: deck top 8.5 in above the soffit.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'handoffs', 'rating-along'], UI = ['vizkit', 'strands', 'view3d', 'xsfig', 'plan', 'dash', 'summary', 'fills', 'sheets'];
const W = loadShared('steps.js', 'barrier.js', 'dxf.js', 'section-fill.js', ...PBD, ...ENG.map(n => path.join(APP, `engine/${n}.js`)), ...UI.map(n => path.join(APP, `ui/${n}.js`)));
W.PSBSections.install();
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} vs ${b}`);
function project(f) {
  const P = W.PSBModel.defaultProject(); Object.assign(P.spans, { lengths: [100], continuity: 'simple' });
  Object.assign(P.xs, { bays: [8, 8, 8], nb: 4, skews: [0, 0], ohL: 3, ohR: 3 }); P.types = W.PSBBridge.newTypes(P); P.design = { g: 2, s: 1 };
  P.xs.dl = W.PSBBridgeDL.defaults(P); P.xs.dl.barL.bw = 1.5; P.xs.dl.barR.bw = 1.5; if (f) f(P); return P;
}
const deDims = P => W.PSBSheets.build(P, { paper: 'D', date: '2026-12-03', fill: 'off' }).D.E.filter(e => e.t === 'DIM' && /^DE = /.test(e.s));

test('PSFNC: the d_e extension lines start on the barrier outline where it stands over the point; elsewhere the deck top; same value', () => {
  const P = project(Q => { Q.xs.dl.barL.bw = 4; }), m = W.PSBXsFig.model(P, 1), fL = m.faces.find(f => f.side === 'L'), fR = m.faces.find(f => f.side === 'R');
  near(fL.x, 48, 'the left traffic face at the 4 ft barrier'); near(fL.xg, 36, 'G1');
  const E = deDims(P); assert.equal(E.length, 2);
  const [eL, eR] = E.slice().sort((a, b) => a.pts[0][0] - b.pts[0][0]);
  const oy = eR.pts[0][1] - m.yTop, ox = eR.pts[1][0] - Math.max(fR.x, fR.xg);   // the right side: both points at the deck top (barrier toe, G4)
  near(eR.pts[1][1] - oy, m.yTop, 'right: deck top');
  near(eL.pts[0][0] - ox, 36, 'G1 point x'); near(eL.pts[0][1] - oy, m.yTop + 8, 'G1 point: on the barrier outline, 8 in above the deck (before: the deck top)');
  near(eL.pts[1][0] - ox, 48, 'face point x'); near(eL.pts[1][1] - oy, m.yTop, 'face point: the barrier toe = the deck top');
  near(eL.meas, 12, 'the measured |d_e| (1 ft, d_e = -1 ft: the face inboard of G1) as before'); assert.equal(eL.s, "DE = -1'-0\"");
  assert.equal(eL.pts[2][1], eL.pts[3][1], 'the dimension line level');
});

test('PSFNC: a fence over the girder line and a sidewalk: the extension line starts on the fence top / sidewalk top', () => {
  const P = project(Q => { Q.xs.dl.barL.bw = 4; Q.xs.dl.swL = { w: 6, t: 8, fence: 0.05, fenceX: 3 }; });
  const m = W.PSBXsFig.model(P, 1), fe = m.app.find(a => a.kind === 'fence' && a.side === 'L'), f = m.faces.find(q => q.side === 'L');
  assert.ok(fe && fe.x0 <= 36 && fe.x1 >= 36, 'the fence post over G1');
  const E = deDims(P), eR = E.slice().sort((a, b) => a.pts[0][0] - b.pts[0][0]).pop(), oy = eR.pts[0][1] - m.yTop, ox = eR.pts[1][0] - 342;
  const eL = E.find(e => e !== eR);
  if (Math.abs(f.x - f.xg) > 1e-6) { assert.ok(eL, 'a left d_e dimension'); const pG = eL.pts.slice(0, 2).find(p => Math.abs(p[0] - ox - 36) < 1e-6); near(pG[1] - oy, fe.y1, 'G1 point on the fence top'); }
  else assert.fail('expected a left d_e dimension (face ' + f.x + ', G1 ' + f.xg + ')');
});

test('DKT: the deck drawn at its total thickness (separate dead-load thickness larger than t_s), t_s and the total labelled; else as before', () => {
  const A = project(), B = project(Q => { Q.base.ts = 8; Q.base.tsSeparate = true; Q.base.tsDL = 8.5; }), C = project(Q => { Q.base.ts = 8; Q.base.tsSeparate = true; Q.base.tsDL = 7; });
  const mA = W.PSBXsFig.model(A, 1), mB = W.PSBXsFig.model(B, 1), mC = W.PSBXsFig.model(C, 1);
  near(mA.tsT, mA.ts, 'no separate thickness: tsT = t_s'); near(mA.yTop - mA.yD, mA.ts, 'drawn at t_s');
  near(mB.ts, 8, 't_s'); near(mB.tsT, 8.5, 'total'); near(mB.yTop - mB.yD, 8.5, 'drawn at the total');
  near(mC.tsT, 8, 'a smaller dead-load thickness: drawn at t_s'); near(mC.yTop - mC.yD, 8, 'C');
  const g = W.PSB3DUI.geom(B); near(g.deck.tsT, 8.5, '3D total'); near(g.deck.yTop - g.deck.yBot, 8.5, '3D drawn at the total'); near(g.deck.ts, 8, '3D t_s kept');
  const txt = P => W.PSBSheets.build(P, { paper: 'D', date: '2026-12-03', fill: 'off' }).D.E.filter(e => e.t === 'TEXT' && /^DECK T = /.test(e.s)).map(e => e.s);
  assert.deepEqual([...txt(B)], ['DECK T = 8.50 IN TOTAL (STRUCTURAL T_S = 8.00 IN)']);
  assert.ok(txt(A).every(s => /^DECK T = [\d.]+ IN$/.test(s)), txt(A).join());
  assert.ok(W.SharedDxf.validate(W.PSBSheets.build(B, { paper: 'D', date: '2026-12-03' }).D.toDXF({ ltscale: 1 })).ok, 'the DXF validates');
});
