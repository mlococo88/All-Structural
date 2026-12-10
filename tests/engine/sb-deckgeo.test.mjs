// DKG (2026-12-09): the deck geometry from Bridge Geometry (apps/steel-bridge/engine/deckgeo.js, window.SBDDeckGeo; HANDOFF.md §4.18)
// and the Export to Revit placed by it (engine/revitexport.js). Geometry only; no design result changes.
// A hand-made payload for the default project (3 spans 110-140-110 ft, 5 girders at 9.5 ft, overhangs 3.25 ft, square supports):
//   a straight alignment due East from (E 1000, N 5000), the girders' w = -19, -9.5, 0, 9.5, 19 ft (+ right of up-station = south),
//   top of deck z = 100 + 0.02 t − 0.02 |w| (2 % grade; crown at w = 0, 2 % each way), t = ft along from the Abut. 1 bearing.
// Hand checks:
//   top of steel (top of the top flange, the deepest section) = deck top at the girder centerline − t_deck/12 − haunch/12, at both ends
//   of every girder and at midspan; the top flange level across (both edges at one elevation); the web plumb (one plan point per
//   web face at a station);
//   the deck top at the crown and at the edges; the deck soffit t_s below the top of the structural slab;
//   the plan: G1 at N 5019, G5 at N 4981; the frame origin (1000, 5000) in the header;
//   every solid passes the mesh check (strict for concrete) and the mock Revit builder makes it with 0 FAILED (full mode);
//   check(): span or girder count refused; a 0.5 ft span difference and a spacing difference are listed as checks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadShared, test, ROOT, QUICK } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'dxf.js', 'section-fill.js', 'barrier.js', 'railings.js', 'revit-export.js', 'deck-geometry.js'].concat(['engine/model.js', 'engine/sections.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js', 'engine/splices.js', 'engine/rating.js', 'engine/welds.js', 'ui/flexure.js', 'ui/loads.js', 'ui/shear.js', 'ui/fatigue.js', 'ui/framing.js', 'ui/rating.js', 'ui/splices.js', 'ui/welds.js',
  'report/data.js', 'report/builders.js', 'engine/drawings.js', 'engine/sheets.js', 'engine/deckgeo.js', 'engine/revitexport.js'].map(E));
const W = loadShared(...FILES), RV = W.SBDRevit, R = W.SharedRevitExport, M = W.SBDModel, DW = W.SBDDrawings, DG = W.SBDDeckGeo;
const J = o => JSON.parse(JSON.stringify(o)), near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

const E0 = 1000, N0 = 5000, zOf = (t, w) => 100 + 0.02 * t - 0.02 * Math.abs(w);
function payload(spans, gw, o) {
  o = o || {}; let t0 = 0;
  const S = spans.map((L, k) => { const cols = [-22.25, ...gw, 22.25].sort((a, b) => a - b).filter((w, i, a) => !i || w > a[i - 1]), n = Math.ceil(L / 5), pts = [];
    for (let r = 0; r <= n; r++) cols.forEach(w => { const t = t0 + L * r / n; pts.push([E0 + t, N0 - w, zOf(t, w)]); });
    const s = { from: `S${k} brg`, to: `S${k + 1} brg`, girders: gw.slice(), edges: [-22.25, 22.25], crown: [0, 0, 0], cols, gi: gw.map(w => cols.indexOf(w)), n, L: gw.map(() => L), pts, seats: gw.map(() => [null, null]) };
    t0 += L; return s; });
  return { _schema: 'bridge-deck-geometry', schemaVersion: 1, producer: 'Bridge Geometry', producerFile: 'Bridge Geometry.html', producedAt: '2026-12-09T12:00:00.000Z',
    project: { name: 'Test', bridgeId: '' }, units: { plan: 'ft', elev: 'ft', offset: 'ft', depth: 'in', skew: 'deg' }, notes: ['n'], coords: { x: 'Easting', y: 'Northing' },
    supports: [0, 1, 2, 3].map(i => ({ name: `S${i}`, sta: 0, skew: 0 })), depths: { slab: o.slab == null ? 8.5 : o.slab, minHaunch: 2 }, spans: S };
}
const GW = [-19, -9.5, 0, 9.5, 19];

test('check(): the default project and a matching payload: no error; counts refused; length and spacing differences listed', () => {
  const P = J(M.defaultProject()), c = DG.check(payload([110, 140, 110], GW), P);
  assert.deepEqual(J(c.err), []); assert.deepEqual(J(c.warn), []); assert.ok(c.rows.length >= 5);
  assert.match(DG.check(payload([110, 250], GW), P).err.join(), /Span count/);
  assert.match(DG.check(payload([110, 140, 110], GW.slice(1)), P).err.join(), /4 girders in Bridge Geometry, 5 here/);
  const w = DG.check(payload([110.5, 140, 110], [-19, -9, 0, 9.5, 19]), P).warn.join(' ');
  assert.match(w, /Span 1: .*0\.50 ft different/); assert.match(w, /bay G2-G3: 9\.00 ft in Bridge Geometry, 9\.50 ft here/);
  const u = payload([110, 140, 110], GW); u.units.plan = 'm'; assert.match(DG.check(u, P).err.join(), /plan must be ft/);
});

test('placed by Bridge Geometry: top of steel, level flanges, plumb webs, the deck surface and the plan', () => {
  const P = J(M.defaultProject()); P.deckGeo = DG.record(payload([110, 140, 110], GW), 'test');
  const r = RV.build(P, { tag: 'SB1', elev: '' }); assert.deepEqual(J(r.errors), []); assert.equal(r.placed, 'geometry');
  assert.deepEqual(J(r.M.project.frame), { x0: 1000, y0: 5000, x: 'Easting', y: 'Northing' });
  const G = DW.model(P), dk = G.deck, comps = r.M.components;
  G.girders.forEach(g => { const c = comps.find(q => q.id === g.label), w = GW[g.i], s0 = g.segs[0];
    // top flange of the first field section: its top face is the highest points of the first solid (polys[0])
    const tf = c.polys[0], top = tf.v.filter(p => Math.abs(p[2] - Math.max(...tf.v.filter(q => Math.abs(q[0] - p[0]) < 1e-9).map(q => q[2]))) < 1e-9);
    const yTopFl = (s0.D + s0.topT - Math.max(...G.girders.map(q => q.Dmax + q.tTmax))) / 12;   // ft: this section's top flange below the deepest one's (0 here)
    [...new Set(top.map(p => p[0].toFixed(6)))].forEach(xs => { const at = top.filter(p => p[0].toFixed(6) === xs);   // x = E − 1000 = t (ft from the Abut. 1 bearing)
      assert.equal(at.length, 2, 'two top edges per station'); near(at[0][2], at[1][2], 1e-9, `${g.label} top flange level at x ${xs}`);
      near(at[0][2], zOf(+xs, w) - (dk.tdeck + dk.haunch) / 12 + yTopFl, 1e-6, `${g.label} top of steel at x ${xs}`); });
    near(Math.max(...tf.v.map(p => p[1])) - Math.min(...tf.v.map(p => p[1])), s0.topB / 12, 1e-9, `${g.label} flange width in plan`);
    near((Math.max(...tf.v.map(p => p[1])) + Math.min(...tf.v.map(p => p[1]))) / 2, -w, 1e-9, `${g.label} plan offset (N − 5000)`);
    const web = c.polys[1], byPlan = new Map(); web.v.forEach(p => { const k = `${p[0].toFixed(6)},${p[1].toFixed(6)}`; byPlan.set(k, (byPlan.get(k) || 0) + 1); });
    assert.ok([...byPlan.values()].every(n => n === 2), `${g.label} web plumb: each plan point has a top and a bottom vertex`); });
  const D = comps.find(q => q.id === 'DECK'), slab = D.polys[0], zTop = (x, w) => zOf(x, w) - (dk.tdeck - dk.ts) / 12;
  const vTop = slab.v.filter(p => Math.abs(p[2] - zTop(p[0], -p[1])) < 1e-6), vBot = slab.v.filter(p => Math.abs(p[2] - (zTop(p[0], -p[1]) - dk.ts / 12)) < 1e-6);
  assert.equal(vTop.length + vBot.length, slab.v.length, 'every slab point on the deck top or the soffit');
  assert.ok(vTop.some(p => Math.abs(p[1]) < 1e-9), 'a slab point on the crown line'); near(Math.max(...slab.v.map(p => p[1])), 22.25, 1e-9, 'left deck edge N 5022.25');
  near(Math.max(...vTop.map(p => p[2])), zTop(360, 0), 1e-9, 'deck top at the crown at Abut. 2');
  // every solid checked, and the mock Revit builder makes them
  assert.equal(r.ok, true);
  if (QUICK) return;
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbdg-')), f = path.join(dir, 'm.json'); fs.writeFileSync(f, R.write(r.M));
  const x = spawnSync('python3', [path.join(ROOT, 'tools/revit/mock_revit.py'), f], { encoding: 'utf8', maxBuffer: 64e6 }); assert.equal(x.status, 0, x.stdout.slice(-3000) + x.stderr);
  assert.doesNotMatch(x.stdout, /FAILED: [1-9]/); fs.rmSync(dir, { recursive: true, force: true });
});

test('placed by Bridge Geometry: studs plumb, cross-frames from girder to girder at their own elevations; place:false is flat', () => {
  const P = J(M.defaultProject()); P.studs.zones = [{ x1: 0, x2: 110, nr: 3, p: 12 }]; P.deckGeo = DG.record(payload([110, 140, 110], GW), 'test');
  const r = RV.build(P, { tag: 'SB1' }); assert.deepEqual(J(r.errors), []);
  const st = r.M.instances.find(i => i.id === 'STUD_G1'); assert.equal(st.at.length, 330);
  st.at.forEach(F => { near(F.z[2], 1, 1e-9, 'stud vertical'); near(Math.hypot(...F.x), 1, 1e-9, 'unit x'); near(F.x[2], 0, 1e-9, 'x horizontal (square to the vertical z)'); });
  const xf = r.M.components.find(c => /^XF/.test(c.id)), zs = xf.polys[0].v.map(p => p[2]); assert.ok(Math.max(...zs) - Math.min(...zs) > 0.1, 'a cross-frame member slopes with the crown');
  const f = RV.build(P, { tag: 'SB1', elev: 250, place: false }); assert.equal(f.placed, 'flat'); assert.deepEqual(J(f.errors), []);
  P.deckGeo.spans.pop(); const m = RV.build(P, { tag: 'SB1', elev: 250 }); assert.equal(m.placed, 'flat'); assert.match(m.warnings.join(), /does not match this model/);
});
