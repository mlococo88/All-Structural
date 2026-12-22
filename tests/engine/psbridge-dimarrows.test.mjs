// PSDA (2026-12-03, engineer: "PS Bridge matches Steel Bridge", LDRA #1821): the Drawings tab's sheets (ui/sheets.js build) are made with
//   SharedDxf.drawing({ …, dimArrows: true }): every dimension ends in filled arrowheads instead of the 45° ticks. The sheets are built
//   twice (the option forced off, and as the app makes them): every entity is the same but each DIM's arrow flag (ar = 1) and its style
//   (SD<k> -> SDA<k>); the extents, sheet list and scales are unchanged; the DXF validates and has the SDA style. Display only.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'handoffs', 'rating-along'], UI = ['vizkit', 'strands', 'view3d', 'xsfig', 'plan', 'dash', 'summary', 'sheets'];
const W = loadShared('steps.js', 'dxf.js', ...PBD, ...ENG.map(n => path.join(APP, `engine/${n}.js`)), ...UI.map(n => path.join(APP, `ui/${n}.js`)));
W.PSBSections.install();
const X = W.SharedDxf, SH = W.PSBSheets, J = v => JSON.parse(JSON.stringify(v));
const P0 = W.PSBModel.newProject(); P0.spans.lengths = [80, 110, 80]; P0.spans.continuity = 'composite'; P0.xs.skews = [15, 15, 15, 15]; P0.xs.nb = 6; P0.xs.bays = [8, 9, 9.5, 9, 8]; P0.types = W.PSBBridge.newTypes(P0); W.PSBBridge.syncSpans(P0);
test('PSDA: the sheets with dimension arrowheads = the sheets without, but for the arrow flag and style of every dimension', () => {
const orig = X.drawing; let tot = { dims: 0, sheets: 0 };
for (const P1 of [W.PSBModel.newProject(), P0]) for (const paper of ['D', 'B']) {
  const P = J(P1); if (W.PSBBridge.fill) W.PSBBridge.fill(P);
  try { X.drawing = o => orig(Object.assign({}, o, { dimArrows: false })); var A = SH.build(J(P), { paper, date: '2026-12-03', combine: false }); } finally { X.drawing = orig; } const B = SH.build(J(P), { paper, date: '2026-12-03', combine: false });
  assert.equal(A.D.E.length, B.D.E.length);
  A.D.E.forEach((e, i) => { const f = B.D.E[i]; if (e.t === 'DIM') { tot.dims++; assert.equal(f.ar, 1); const { ar, ds, ...g } = f; const { ds: ds0, ...g0 } = e; assert.equal(ds, ds0.replace(/^SD/, 'SDA')); assert.deepEqual(J(g), J(g0)); } else assert.deepEqual(J(f), J(e)); });
  assert.deepEqual(J(A.sheets.map(s => [s.id, s.k, s.over])), J(B.sheets.map(s => [s.id, s.k, s.over])));
  assert.deepEqual(J(A.D.bbox(0)), J(B.D.bbox(0)));
  const dB = B.D.toDXF({ ltscale: 1 }); assert.ok(X.validate(dB).ok); assert.ok(/\nSDA/.test(dB)); tot.sheets += B.sheets.length;
}
assert.ok(tot.dims > 300 && tot.sheets > 100, JSON.stringify(tot));
});
