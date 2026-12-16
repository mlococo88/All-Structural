// Steel Bridge Design DKOH phase 2 (2026-12-16, engineer request and decisions): the thickened deck overhang (deck.tOH) drawn and modelled:
// the typical cross-section (a step at the exterior girders' top flange tips, an OVERHANG dimension, the general note), and the Revit
// export's deck piece (the two overhang strips below the slab). Absent: unchanged. Made-up bridges only.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'section-fill.js', 'barrier.js', 'railings.js', 'revit-export.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/welds.js',
  'report/data.js', 'report/builders.js', 'engine/drawings.js', 'engine/sheets.js', 'engine/revitexport.js'].map(E));
const W = loadShared(...FILES), RV = W.SBDRevit, R = W.SharedRevitExport, M = W.SBDModel, DW = W.SBDDrawings, X = W.SharedDxf;
const J = o => JSON.parse(JSON.stringify(o)), near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const proj = tOH => { const P = J(M.defaultProject()); if (tOH != null) P.deck.tOH = tOH; return P; };
const ents = (Rp, layer, type) => Rp.entities.filter(e => e.layer === layer && e.type === type);

test('section: the deck outline steps at the exterior flange tips; OVERHANG dimension; general note', () => {
  const P = proj(10.5), G = DW.model(P), dk = G.deck; near(dk.tX, 10.5 - dk.tdeck, 1e-12, 't_OH − t_deck'); assert.equal(dk.tOH, 10.5);
  const S = X.drawing({ prefix: 'S-' }); DW.section(G, S); const Rs = X.parse(S.toDXF()), pl = ents(Rs, 'S-DECK', 'POLYLINE')[0].verts;
  const hh = dk.haunch, yDT = hh + dk.tdeck, yO = hh - dk.tX, s0 = G.girders[0].segs[0], xL = -dk.ohL * 12, tL = -s0.topB / 2;
  assert.equal(pl.length, 8); near(Math.min(...pl.map(v => v[1])), yO, 1e-9, 'overhang soffit'); near(Math.max(...pl.map(v => v[1])), yDT, 1e-9, 'deck top');
  assert.ok(pl.some(v => Math.abs(v[0] - tL) < 1e-9 && Math.abs(v[1] - yO) < 1e-9), 'step at the G1 flange tip');
  assert.ok(pl.some(v => Math.abs(v[0] - xL) < 1e-9 && Math.abs(v[1] - yO) < 1e-9), 'deck edge at the overhang soffit');
  const dt = ents(Rs, 'S-DIMS', 'TEXT').map(e => e.get(1)); assert.ok(dt.includes('OVERHANG 10 1/2"'), JSON.stringify(dt.filter(t => /DECK|OVERH/.test(t)))); assert.ok(dt.includes('DECK 8 1/2"'));
  const nt = Rs.entities.filter(e => e.type === 'TEXT' || e.type === 'MTEXT').map(e => e.get(1)).join(' ').replace(/\s+/g, ' ');
  assert.match(nt, /THICKENED OVERHANGS 10 1\/2 IN\. TOTAL, FROM THE DECK EDGE TO THE EXTERIOR GIRDER TOP FLANGE TIP/, 'general note');
  const S0 = X.drawing({ prefix: 'S-' }); DW.section(DW.model(proj()), S0); const R0 = X.parse(S0.toDXF());
  assert.equal(ents(R0, 'S-DECK', 'POLYLINE')[0].verts.length, 4, 'absent: the rectangle as before');
});

test('Revit: the deck piece gains the two overhang strips, (t_OH − t_deck) thick below the slab', () => {
  const r0 = RV.build(proj(), { tag: 'SB1', elev: 250 }), r1 = RV.build(proj(10.5), { tag: 'SB1', elev: 250 }); assert.deepEqual(J(r1.errors), []);
  const D0 = r0.M.components.find(q => q.id === 'DECK'), D1 = r1.M.components.find(q => q.id === 'DECK'), G = DW.model(proj(10.5)), dk = G.deck;
  assert.equal(D1.polys.length, D0.polys.length + 2);
  const add = D1.polys.filter(p => !D0.polys.some(q => JSON.stringify(q) === JSON.stringify(p)));
  assert.equal(add.length, 2);
  add.forEach(p => { const z = p.v.map(v => v[2]); near(Math.max(...z), 250 - dk.ts / 12, 1e-9, 'strip top = slab soffit'); near(Math.min(...z), 250 - (dk.ts + dk.tX) / 12, 1e-9, 'strip bottom');
    const plan = Math.abs(R.area2(p.v.slice(0, 4))); near(R.volume(p), plan * dk.tX / 12, 1e-6, 'strip volume'); });
  const s0 = G.girders[0].segs[0], b = dk.ohL - s0.topB / 24; console.log(`       G1 side: b_x = ${dk.ohL.toFixed(3)} − ${(s0.topB / 2).toFixed(2)}/12 = ${b.toFixed(4)} ft, ${dk.tX.toFixed(2)} in below the slab`);
  assert.match(D1.info, /thickened overhangs/);
});
