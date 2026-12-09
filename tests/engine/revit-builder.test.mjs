// tools/revit (the Revit half of the export toolkit): the builder dry-runs against the mock Revit API on a sample model made with
// shared/revit-export.js, the .dyn embeds the current build_model.py, and the committed sample model file is up to date.
// The sample: a 20 ft concrete slab (family, with 2 #5 bars), one steel girder (DirectShape, with parameters), 6 studs placed by
// transform (merged), 2 bearing plates placed one per point. Regenerate the committed sample with
//   REVIT_SAMPLE_WRITE=1 node tests/engine/run.mjs revit-builder
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test, loadShared, ROOT } from './harness.mjs';

const R = loadShared('revit-export.js').SharedRevitExport;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const TOOLS = path.join(ROOT, 'tools/revit'), SAMPLE = path.join(TOOLS, 'sample-model.json');

function sample() {
  const M = R.model({ tag: 'ASDEMO', name: 'Toolkit sample: one girder under a slab', coords: 'X along the girder, Y to the left, Z = elevation (ft)', level: { name: 'ASDEMO Datum EL 100.00', elev: 100 } });
  M.comp({ id: 'SLAB', name: 'Deck slab', material: 'concrete', stage: 'deck', info: '20 ft x 6 ft x 8 in', polys: [R.prism([[0, -3], [20, -3], [20, 3], [0, 3]], () => 103, () => 103 + 8 / 12)], params: { Thickness: '8 in' } });
  const web = R.box([0, -0.03125, 100.0625], X, Y, Z, [20, 0.0625, 2.75]), bf = R.box([0, -0.5, 100], X, Y, Z, [20, 1, 0.0625]), tf = R.box([0, -0.5, 102.8125], X, Y, Z, [20, 1, 0.0625]);
  M.comp({ id: 'G1', name: 'Girder 1', material: 'steel', category: 'framing', stage: 'steel', polys: [bf, web, tf], params: { Mark: 'G1', Grade: 'A709 50W', 'Plate sizes': 'TF 12 x 3/4, web 33 x 3/4, BF 12 x 3/4' } });
  M.inst({ id: 'STUD', name: 'Shear stud 7/8 x 6', category: 'connection', stage: 'studs', merge: true, params: { Size: '7/8 in x 6 in' },
    poly: R.prism(R.circle(0, 0, 0.875 / 24, 12), () => 0, () => 0.5), at: [2, 6, 10, 14, 18, 19].map(x => ({ o: [x, 0, 102.875], x: X, z: Z })) });
  M.inst({ id: 'BRG', name: 'Bearing plate', category: 'bearing', stage: 'bearings', material: 'steel', poly: R.box([-0.5, -0.75, -0.125], X, Y, Z, [1, 1.5, 0.125]),
    at: [{ o: [0.75, 0, 100], x: X, z: Z, params: { Mark: 'B1' } }, { o: [19.25, 0, 100], x: X, z: Z, params: { Mark: 'B2' } }] });
  [-1, 1].forEach((y, i) => M.bar({ mark: 'S1', size: '#5', host: 'SLAB', partition: 'DECK', where: 'bottom, longitudinal', segs: [{ t: 'L', a: [0.2, y, 103.15], b: [19.8, y, 103.15] }] }));
  return M;
}

test('the sample model passes the mesh check and matches the committed tools/revit/sample-model.json', () => {
  const M = sample(); assert.deepEqual(JSON.parse(JSON.stringify(R.modelCheck(M))), []);
  const txt = R.write(M);
  if (process.env.REVIT_SAMPLE_WRITE) fs.writeFileSync(SAMPLE, txt + '\n');
  assert.equal(fs.readFileSync(SAMPLE, 'utf8').trim(), txt, 'sample-model.json is stale: regenerate it (header of this test)');
});

test('the .dyn embeds the current build_model.py (run tools/revit/update_dyn.py after a change)', () => {
  const d = JSON.parse(fs.readFileSync(path.join(TOOLS, 'AllStructural_Build.dyn'), 'utf8')), code = fs.readFileSync(path.join(TOOLS, 'build_model.py'), 'utf8');
  const py = d.Nodes.filter(n => n.NodeType === 'PythonScriptNode'); assert.equal(py.length, 1); assert.equal(py[0].Code, code);
  assert.equal(py[0].Engine, 'CPython3');
});

test('shared/revit-dyn.js carries the .dyn exactly (the apps\' download; run tools/revit/update_dyn.py after a change)', () => {
  const D = loadShared('revit-dyn.js').SharedRevitDyn;
  assert.equal(D.file, 'AllStructural_Build.dyn');
  assert.equal(D.text, fs.readFileSync(path.join(TOOLS, 'AllStructural_Build.dyn'), 'utf8'));
  assert.equal(typeof D.download, 'function');
});

test('build_model.py dry-runs on the sample against the mock Revit API: 0 FAILED, every stage built', () => {
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) { console.log('       python3 not found: skipped'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'revit-')), f = path.join(dir, 'model.json'); fs.writeFileSync(f, R.write(sample()));
  const r = spawnSync('python3', [path.join(TOOLS, 'mock_revit.py'), f], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const runs = r.stdout.split('---\n');
  assert.match(runs[0], /Stages in the file: deck, steel, studs, bearings, rebar/); assert.match(runs[0], /Set the Run toggle to True/);
  assert.match(runs[1], /Made deck: 1/); assert.match(runs[1], /Made steel: 1/); assert.match(runs[1], /Made studs \(placed\): 6/); assert.match(runs[1], /Made bearings \(placed\): 2/);
  assert.match(runs[1], /Made rebar S1: 2/); assert.match(runs[1], /SLAB can host rebar: True/); assert.match(runs[1], /Replaced: removed 2 elements/);
  assert.match(runs[2], /Cleanup: deleted/);
  fs.rmSync(dir, { recursive: true, force: true });
});

// 2026-12-09 (PS Bridge strands, REVX-R): a strand size makes its own bar type (never a reinforcing bar of about the same diameter:
// 0.6 in strand is not the #5 the mock project has), and a U-shaped bar (first and last legs parallel) gets its plane from a leg that
// is not parallel to the first (before: "zero vector", every such bar failed)
test('build_model.py: a strand bar type is created, not matched to #5; a U-shaped stirrup is made', () => {
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) { console.log('       python3 not found: skipped'); return; }
  const M = R.model({ tag: 'ASSTR', name: 'strand and stirrup', coords: 'ft', level: { name: 'L', elev: 100 } });
  M.comp({ id: 'BM', name: 'Beam', material: 'concrete', stage: 'girders', polys: [R.box([0, -0.5, 100], X, Y, Z, [20, 1, 2])] });
  M.bar({ mark: 'PS', size: '0.6 in strand', host: 'BM', partition: 'BM', segs: [{ t: 'L', a: [0, 0, 100.2], b: [20, 0, 100.2] }] });
  [5, 10].forEach(x => M.bar({ mark: 'V', size: '#4', host: 'BM', partition: 'BM', segs: [{ t: 'L', a: [x, -0.35, 100.15], b: [x, -0.35, 101.85] }, { t: 'L', a: [x, -0.35, 101.85], b: [x, 0.35, 101.85] }, { t: 'L', a: [x, 0.35, 101.85], b: [x, 0.35, 100.15] }] }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'revit-')), f = path.join(dir, 'model.json'); fs.writeFileSync(f, R.write(M));
  const r = spawnSync('python3', [path.join(TOOLS, 'mock_revit.py'), f], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr);
  const run = r.stdout.split('---\n')[1];
  assert.match(run, /Created rebar bar type 0\.6 in strand \(0\.6" diameter\)/); assert.match(run, /Made rebar PS: 1/); assert.match(run, /Made rebar V: 2/); assert.ok(!/FAILED/.test(run), run);
  fs.rmSync(dir, { recursive: true, force: true });
});
