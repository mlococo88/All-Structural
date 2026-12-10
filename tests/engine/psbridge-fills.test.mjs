// PSFIL (2026-12-03, engineer: the Steel Bridge section fills, SFIL #1824, for PS Bridge; the precast girder in a colour of its own): the
//   Drawings tab sheets (ui/sheets.js build) with the section fills of ui/fills.js (P.drawings.fill; absent = Color). Display and export only.
//   1. Each mode is the 'off' set plus background entities only: with those taken out, every other entity is the same, in the same order;
//      the sheet list, scales and extents are unchanged; the DXF validates.
//   2. The layers: Color -> *-FILL (S-DECK-FILL ACI 8, S-APPR-FILL ACI 43, S-GRDR-FILL ACI 113) and no *-HATCH; Hatch -> *-HATCH only;
//      Color + hatch -> both; the preview colours #8f9aa5 / #b9935a / #5e9c76 at 50 % (30 % under the stipple).
//   3. A region with holes is filled exactly: the band SOLIDs of a box beam (rectangular void) and a voided slab (round voids, 32-gons)
//      add up to the outline's area less the voids'; no stipple element lies in a void.
//   4. modeOf: absent / unknown -> 'color'; the model check warns on an unknown value (no error).
// Hand check (3): a 48 x 39 in box with a 38 x 29 in void: 48·39 − 38·29 = 1872 − 1102 = 770 in² (the library outline: its own area).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const ENG = ['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl', 'fields', 'inputcheck', 'handoffs', 'rating-along'], UI = ['vizkit', 'strands', 'view3d', 'xsfig', 'plan', 'dash', 'summary', 'fills', 'sheets'];
const W = loadShared('steps.js', 'dxf.js', 'section-fill.js', ...PBD, ...ENG.map(n => path.join(APP, `engine/${n}.js`)), ...UI.map(n => path.join(APP, `ui/${n}.js`)));
W.PSBSections.install();
const X = W.SharedDxf, SH = W.PSBSheets, F = W.PSBFills, J = v => JSON.parse(JSON.stringify(v));
const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const P0 = W.PSBModel.newProject(); P0.spans.lengths = [80, 110]; P0.spans.continuity = 'composite'; P0.xs.skews = [0, 0, 0]; P0.xs.nb = 5; P0.xs.bays = [8, 9, 9, 8]; P0.types = W.PSBBridge.newTypes(P0);
const box = name => { const P = W.PSBModel.newProject(); P.base.girder = name; P.xs.nb = 4; P.xs.bays = [4, 4, 4]; P.types = W.PSBBridge.newTypes(P); return P; };
const projects = [W.PSBModel.newProject(), P0, box('AASHTO BIII-36 (39in)'), box('AASHTO SIII-36 (18in)')];
const nonBg = D => D.E.filter(e => !e.bg);

test('PSFIL: every mode = the off set plus background entities; same sheets, scales and extents; the DXF validates', () => {
  let n = 0;
  for (const P1 of projects) for (const paper of ['D', 'B']) {
    const P = J(P1); if (W.PSBBridge.fill) W.PSBBridge.fill(P);
    const A = SH.build(J(P), { paper, date: '2026-12-03', fill: 'off' });
    assert.equal(A.D.E.filter(e => e.bg).length, 0, 'off: no fill entity');
    assert.ok(!Object.keys(A.D.L).some(l => /-(FILL|HATCH)$/.test(l)), 'off: no fill layer');
    for (const mode of ['color', 'hatch', 'both']) {
      const B = SH.build(J(P), { paper, date: '2026-12-03', fill: mode });
      assert.deepEqual(J(nonBg(B.D)), J(A.D.E), mode);
      assert.deepEqual(J(A.sheets.map(s => [s.id, s.k, s.over])), J(B.sheets.map(s => [s.id, s.k, s.over])));
      assert.deepEqual(J(A.D.bbox(0)), J(B.D.bbox(0)));
      assert.ok(X.validate(B.D.toDXF({ ltscale: 1 })).ok, mode + ' DXF');
      const L = Object.keys(B.D.L), fill = L.filter(l => /-FILL$/.test(l)), hat = L.filter(l => /-HATCH$/.test(l));
      assert.equal(fill.length > 0, mode !== 'hatch', mode + ' FILL layers ' + fill); assert.equal(hat.length > 0, mode !== 'color', mode + ' HATCH layers ' + hat);
      if (mode !== 'hatch') { assert.equal(B.D.L['S-GRDR-FILL'].color, 113); assert.equal(B.D.L['S-DECK-FILL'].color, 8);
        const sol = B.D.E.filter(e => e.bg && e.t === 'SOLID'), op = mode === 'both' ? 0.3 : 0.5;
        assert.ok(sol.every(e => e.fo === op && ['#8f9aa5', '#b9935a', '#5e9c76'].includes(e.sc)));
        assert.ok(sol.some(e => e.sc === '#5e9c76' && e.pp) && sol.some(e => e.sc === '#8f9aa5' && e.pp), 'girder and deck previews'); }
      n++;
    }
  }
  assert.equal(n, 24);
});

test('PSFIL: the app default is Color (P.drawings absent), an unknown value reads as Color with a warning', () => {
  const P = J(projects[0]); if (W.PSBBridge.fill) W.PSBBridge.fill(P);
  assert.equal(F.modeOf(P), 'color'); assert.equal(F.modeOf({ drawings: { fill: 'x' } }), 'color'); assert.equal(F.modeOf({ drawings: { fill: 'hatch' } }), 'hatch');
  const B = SH.build(J(P), { paper: 'D', date: '2026-12-03' }), C = SH.build(J(P), { paper: 'D', date: '2026-12-03', fill: 'color' });
  assert.deepEqual(J(B.D.E), J(C.D.E));
  const v0 = W.PSBModel.validate(P), q = J(P); q.drawings = { fill: 'x' }; const v1 = W.PSBModel.validate(q);
  assert.equal(v1.errors.length, v0.errors.length); assert.ok(v1.warnings.some(w => w.path === 'drawings.fill' || /Section fills/.test(w.msg || w.message || JSON.stringify(w))));
  q.drawings = { fill: 'both' }; assert.equal(W.PSBModel.validate(q).warnings.length, v0.warnings.length);
});

test('PSFIL: regions with holes: the band SOLIDs = the outline less the voids; the stipple stays out of the voids', () => {
  const O = [[0, 0], [48, 0], [48, 39], [0, 39]], H = [[[5, 5], [43, 5], [43, 34], [5, 34]]];
  const sum = Q => Q.reduce((a, q) => a + area(q), 0);
  assert.ok(Math.abs(sum(F.bands(O, H)) - 770) < 1e-9, String(sum(F.bands(O, H))));
  const C = [F.circle(12, 9, 10), F.circle(24, 9, 10), F.circle(36, 9, 10)], O2 = [[0, 0], [48, 0], [48, 18], [0, 18]];
  assert.ok(Math.abs(sum(F.bands(O2, C)) - (48 * 18 - 3 * area(C[0]))) < 1e-6);
  // the library sections through the strand sheet: the girder SOLIDs of one section = its outline less its voids
  for (const P1 of projects.slice(2)) { const P = J(P1); if (W.PSBBridge.fill) W.PSBBridge.fill(P);
    const B = SH.build(P, { paper: 'D', date: '2026-12-03', fill: 'both' }), s = B.sheets.find(q => /^strd/.test(q.id)); assert.ok(s, 'strand sheet');
    const E = B.D.E.slice(s.i0, s.i1), G = E.filter(e => e.bg && e.t === 'SOLID' && e.l === 'S-GRDR-FILL'), first = G.filter(e => e.pp);
    assert.equal(first.length, 2, 'two sections (end, midspan)');
    const outl = E.filter(e => !e.bg && e.t === 'PL' && e.l === 'S-GRDR' && e.closed).map(e => e.pts);
    const voids = E.filter(e => !e.bg && e.l === 'S-GRDR-VOID');
    assert.ok(voids.length > 0, 'voids drawn');
    const vArea = voids.reduce((a, e) => a + (e.t === 'CIRCLE' ? area(F.circle(0, 0, 2 * e.r)) : area(e.pts)), 0);
    const oArea = outl.slice(0, 2).reduce((a, p) => a + area(p), 0);
    assert.ok(Math.abs(G.reduce((a, e) => a + area(e.pts), 0) - (oArea - vArea)) < 1e-6 * oArea, `${P.base.girder}: fill ${G.reduce((a, e) => a + area(e.pts), 0)} vs ${oArea - vArea}`);
    const dots = E.filter(e => e.bg && e.t === 'CIRCLE' && e.l === 'S-GRDR-HATCH'); assert.ok(dots.length > 20);
    const vPolys = voids.map(e => e.t === 'CIRCLE' ? F.circle(e.pts[0][0], e.pts[0][1], 2 * e.r) : e.pts);
    assert.ok(dots.every(d => !vPolys.some(v => inPoly(d.pts[0][0], d.pts[0][1], v))), 'no dot in a void');
  }
});
