// Steel Bridge TS8X (2026-12-03, engineer decision): the owner rule TS8 (RIDOT BDM 6.4: transverse stiffeners on one side of the fascia
// beam only, not exposed to view; MassDOT 3.6.3.2, CTDOT V2 6.10.11.1.1 alike) decides "exterior (fascia) girder" from the girder type's
// lines (G1 or G_n, or any line of the type is one of them: SBDModel.typeLines / isExtLine), no longer from the stiffener row name
// containing "exterior" or "fascia" (fixlog SBRF-O1). The row names of this project's analysis are "G<type no.>, …": before, TS8's
// "side of the web" item never ran.
//   CHECK CASE (made up): 60 ft simple span, 10 girders at 4 ft, RIDOT; type "Interior" on G2–G9, type "Exterior" on G1, G10;
//   stiffeners Type A and connection plates Type B one plate each (sides 1).
//     Exterior type: every TS8 row gets "side of the web": one plate, pass; with pairs (sides 2): fail (exposed to view).
//     Interior type: no "side of the web" item (RIDOT has no pairs rule), pairs or not.
//   Before: no "side of the web" item on either type (rows named "G1, …", "G2, …").
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const W = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', ...['engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'ui/sub.js', 'ui/shear.js', 'ui/rating.js'].map(E));
const M = W.SBDModel, J = v => JSON.parse(JSON.stringify(v));

function bridge(sides) {
  const P = J(M.defaultProject()); P.spans = { lengths: [60], continuity: 'simple' }; P.xs = M.defaultXs({ spans: P.spans });
  P.xs.nb = 10; P.xs.bays = new Array(9).fill(4); P.xs.ohL = 2; P.xs.ohR = 2; P.ownerRules = { owner: 'RIDOT', eta: { D: 'no', R: 'no', I: 'no', eD: 1, eR: 1, eI: 1 } };
  const seg = { x0: 0, x1: 60, D: 30, tw: 0.5, topB: 12, topT: 0.75, botB: 14, botT: 1.0 };
  P.girders = [{ id: 'G1', label: 'Interior', position: 'interior', beff: 48, segments: [{ ...seg }] }, { id: 'G2', label: 'Exterior', position: 'exterior', beff: 48, segments: [{ ...seg }] }];
  M.setLines(P, 0, [1, 2, 3, 4, 5, 6, 7, 8]); M.setLines(P, 1, [0, 9]); P.girders[0].line = 5; P.girders[1].line = 0; P.framing.splices = [];
  const st = P.stiffeners; st.layout.web = 'stiffened'; Object.values(st.transverse.types).forEach(t => { t.sides = sides; t.tp = 0.5; });
  return P;
}
const ts8 = (P, g) => { const B = W.SBDShearUI.build({ P, g, src: 'analysis' }); assert.ok(!B.err, B.err); assert.ok(B.TS && B.TS.rows.length, 'stiffener rows'); return { B, c: B.tsC.find(c => c.id === 'TS8') }; };

test('TS8X: RIDOT fascia rule on the exterior type (lines G1, G10) from its lines, not the row name; interior type none', () => {
  const one = bridge('1'), pr = bridge('2');
  { const { B, c } = ts8(one, 1), side = c.items.filter(i => /side of the web/.test(i.loc));
    assert.ok(B.TS.rows.every(r => !/exterior|fascia/i.test(r.name)), 'the row names do not say exterior');
    assert.equal(side.length, B.TS.rows.length, 'one "side of the web" item per row'); assert.ok(side.every(i => i.st === 'pass'));
    const st = W.SBDStiffeners.transverseSteps(B.TS, B.TS.rows[0]).find(s => s.id === `ts${B.TS.rows[0].i}.own`);
    assert.match(st.note, /Exterior \(fascia\) girder: yes \(line G1, G10 of this girder type is an exterior line \(G1 or G10\)\)/); }
  { const { B, c } = ts8(pr, 1), side = c.items.filter(i => /side of the web/.test(i.loc));
    assert.equal(side.length, B.TS.rows.length); assert.ok(side.every(i => i.st === 'fail'), 'pairs on the fascia girder fail'); assert.equal(c.status, 'fail'); }
  for (const P of [one, pr]) { const { B, c } = ts8(P, 0); assert.equal(c.items.filter(i => /side of the web/.test(i.loc)).length, 0, 'interior type: none');
    const st = W.SBDStiffeners.transverseSteps(B.TS, B.TS.rows[0]).find(s => s.id === `ts${B.TS.rows[0].i}.own`);
    assert.match(st.note, /Exterior \(fascia\) girder: no \(the lines of this girder type \(G2, G3, G4, G5, G6, G7, G8, G9\) are interior lines; G1 and G10 are exterior\)/); }
});

test('TS8X: without env.ext (GirderDetail module input) the row name still decides, as GirderDetail', () => {
  const SB = W.SBDStiffeners, p = J(SB.TS_DEFAULT); p.rows[0].name = 'Exterior girder, first stiffener'; p.types.A.sides = '2';
  const C = R => SB.transverseChecks(R).find(c => c.id === 'TS8'), side = R => C(R).items.filter(i => /side of the web/.test(i.loc));
  assert.equal(side(SB.transverse(J(p), { owner: 'RIDOT' })).length, 1);
  assert.equal(side(SB.transverse(J(p), { owner: 'RIDOT', ext: false })).length, 0, 'env.ext false wins over the name');
  assert.equal(side(SB.transverse(J(p), { owner: 'RIDOT', ext: true })).length, 2, 'env.ext true: every row');
});
