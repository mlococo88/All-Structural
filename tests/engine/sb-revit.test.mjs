// REVX-2 (apps/steel-bridge/engine/revitexport.js, window.SBDRevit): the bridge as a Revit model file, the 3D view's pieces as exact
// solids (geometry only; no result changes). Checks on the default project (3 spans 110-140-110 ft, 5 girders):
//   every solid passes the Revit mesh check (closed, no warp, no short edge; concrete: no slivers, no self-intersection);
//   the girders' steel volume = Σ over segments of (b_t t_t + D t_w + b_b t_b) L / 144 (ft³), each girder's Weight = 490 × volume;
//   the top of the deck is at the entered elevation, its underside at elev − t_s/12; the deck slab volume = plan area × t_s/12;
//   the file dry-runs in the mock Revit builder with 0 FAILED (tools/revit/mock_revit.py);
//   errors: a bad tag, a blank elevation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadShared, test, ROOT, QUICK } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'barrier.js', 'railings.js', 'revit-export.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/welds.js',
  'report/data.js', 'report/builders.js', 'engine/drawings.js', 'engine/sheets.js', 'engine/revitexport.js'].map(E));
const W = loadShared(...FILES), RV = W.SBDRevit, R = W.SharedRevitExport, M = W.SBDModel, DW = W.SBDDrawings;
const J = o => JSON.parse(JSON.stringify(o)), near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('inputs: tag and elevation are required', () => {
  const P = J(M.defaultProject());
  assert.match(RV.build(P, { tag: 'bad tag', elev: 100 }).errors.join(), /tag/);
  assert.match(RV.build(P, { tag: 'SB1', elev: '' }).errors.join(), /elevation/);
});

test('default project: every solid passes the mesh check; girder volumes and weights; deck at the entered elevation', () => {
  const P = J(M.defaultProject()), r = RV.build(P, { tag: 'SB1', elev: 250 });
  assert.deepEqual(J(r.errors), []); assert.equal(r.ok, true);
  const G = DW.model(P), comps = r.M.components;
  G.girders.forEach(g => { const c = comps.find(q => q.id === g.label), v = c.polys.reduce((a, p) => a + R.volume(p), 0);
    const hand = g.segs.reduce((a, s) => a + (s.topB * s.topT + s.D * s.tw + s.botB * s.botT) * (s.s1 - s.s0) * 12 / 1728, 0);
    near(v, hand, 1e-9 * hand, `${g.label} steel volume`); assert.equal(c.params.Weight, `${Math.round(v * 490)} lb`); assert.equal(c.category, 'OST_StructuralFraming'); });
  const D = comps.find(q => q.id === 'DECK'); assert.equal(D.kind, 'family');
  const zs = D.polys[0].v.map(p => p[2]); near(Math.max(...zs), 250, 1e-9, 'top of deck'); near(Math.min(...zs), 250 - G.deck.ts / 12, 1e-9, 'deck soffit');
  const plan = Math.abs(R.area2(D.polys[0].v.slice(0, 4))); near(R.volume(D.polys[0]), plan * G.deck.ts / 12, 1e-6, 'slab volume');
  assert.ok(r.counts.girders === G.nb && (r.counts.studs > 0) === G.girders.some(g => g.studs.length) && r.counts['cross-frames'] > 0 && r.counts.bearings > 0, JSON.stringify(r.counts));
  assert.ok(r.M.instances.every(i => i.merge), 'studs merged');
  assert.ok(r.warnings.some(w => /field splice/.test(w)), 'splices need the results');
});

test('with the Drawings results: splice plates and every bolt; the file dry-runs in the mock builder', () => {
  if (QUICK) { console.log('       QUICK: the analysis for the splice results is skipped'); return; }
  const P = J(M.defaultProject()), G = DW.model(P), RS = W.SBDSheets.results(P, G), r = RV.build(P, { tag: 'SB1', elev: 250, RS });
  assert.deepEqual(J(r.errors), []); assert.ok(r.counts['field splices'] > 0 && r.counts['splice bolts'] > 0, JSON.stringify(r.counts));
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbrvt-')), f = path.join(dir, 'm.json'); fs.writeFileSync(f, R.write(r.M));
  const x = spawnSync('python3', [path.join(ROOT, 'tools/revit/mock_revit.py'), f], { encoding: 'utf8', maxBuffer: 64e6 }); assert.equal(x.status, 0, x.stdout.slice(-3000) + x.stderr);
  assert.match(x.stdout, /Made steel: \d+/); assert.match(x.stdout, /Made splices: \d+/); assert.match(x.stdout, /Made splices \(placed\): \d+/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('studs: one merged element per girder, one placement per stud (zone 0-110 ft, 3 per row at 12 in: 110 rows)', () => {
  const P = J(M.defaultProject()); P.studs.zones = [{ x1: 0, x2: 110, nr: 3, p: 12 }];
  const r = RV.build(P, { tag: 'SB1', elev: 100 }); assert.deepEqual(J(r.errors), []);
  const st = r.M.instances.filter(i => /^STUD_/.test(i.id)); assert.equal(st.length, 5);
  st.forEach(i => { assert.equal(i.at.length, 330, i.id); assert.equal(i.merge, true); assert.deepEqual(J(i.at[0].z), [0, 0, 1]); });
});
