// REVX-2 (apps/ps-bridge/engine/revitexport.js, window.PSBRevit): the bridge as a Revit model file, the 3D view's pieces as exact closed
// solids (geometry only; no result changes). Checks:
//   inputs: a bad tag, a blank elevation;
//   the default project: every solid passes the Revit mesh check; the top of the deck at the entered elevation, its underside at
//     elev − t_s/12, the slab volume = plan area × t_s/12; each girder's volume = its section area × its length (hand: the shape's outline);
//   every girder section of the library (I-girders, bulb tees, NEXT, box beams, voided slabs, the MassDOT shapes): the girder solids pass
//     the mesh check, their end caps are convex faces (no triangle: Revit rejects slivers in concrete), and volume / length = the outline
//     area less the voids (voided sections cut into two solids at the voids' centre: within 1 %, the round voids as 24-sided polygons);
//   a 2-span continuous skewed project with diaphragms and a barrier by its geometry: the closure pour on the pier line, the diaphragms,
//     the barrier outline's volume = its area × length; the file dry-runs in the mock Revit builder with 0 FAILED.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const RV = W.PSBRevit, R = W.SharedRevitExport, M = W.PSBModel, V3 = W.PSB3DUI;
const J = o => JSON.parse(JSON.stringify(o)), near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
function project(f) { const P0 = M.newProject(); if (f) f(P0); P0.types = W.PSBBridge.newTypes(P0); P0.xs.dl = W.PSBBridgeDL.defaults(P0); if (f && f.after) f.after(P0); return M.importJSON(M.exportJSON(P0)).project; }
const outlineArea = q => Math.abs(R.area2(q.half.concat(q.half.slice().reverse().map(p => [-p[0], p[1]])))) - q.voids.reduce((s, v) => s + (v.type === 'rect' ? v.w * v.h : Math.PI * v.d * v.d / 4), 0);

test('inputs: tag and elevation are required', () => {
  const P = project();
  assert.match(RV.build(P, { tag: 'bad tag', elev: 100 }).errors.join(), /tag/);
  assert.match(RV.build(P, { tag: 'PB1', elev: '' }).errors.join(), /elevation/);
});

test('default project: mesh check; deck at the entered elevation; slab and girder volumes by hand', () => {
  const P = project(), r = RV.build(P, { tag: 'PB1', elev: 250 }), G = V3.geom(P);
  assert.deepEqual(J(r.errors), []); assert.equal(r.ok, true); assert.equal(r.placed, 'flat');
  const comps = r.M.components, D = comps.find(c => c.id === 'DECK'); assert.equal(D.kind, 'family');
  const zs = D.polys[0].v.map(p => p[2]); near(Math.max(...zs), 250, 1e-9, 'top of deck'); near(Math.min(...zs), 250 - G.deck.tsT / 12, 1e-9, 'deck soffit');
  near(R.volume(D.polys[0]), Math.abs(R.area2(D.polys[0].v.slice(0, 4))) * G.deck.tsT / 12, 1e-6, 'slab volume');
  G.haunch.forEach((h, i) => near(R.volume(D.polys[1 + i]), (h.x1 - h.x0) * h.w * (h.y1 - h.y0) / 1728, 1e-6, `haunch ${i + 1}`));
  G.girders.forEach(q => { const c = comps.find(x => x.id === `S${q.s}_G${q.g}`); assert.equal(c.kind, 'family'); assert.equal(c.params.Mark, `S${q.s}-G${q.g}`);
    near(c.polys.reduce((a, p) => a + R.volume(p), 0), outlineArea(q) * (q.x1 - q.x0) / 1728, 1e-6, `S${q.s}_G${q.g} volume`);
    // the girder's soffit at elev − (deck top − girder soffit) / 12
    near(Math.min(...c.polys[0].v.map(p => p[2])), 250 - (G.deck.yTop - q.yBot) / 12, 1e-9, 'girder soffit'); });
  assert.deepEqual(J(r.counts), { girders: 5, deck: 1, appurtenances: 2, bearings: 10, strands: 200, stirrups: r.counts.stirrups, 'splitting bars': r.counts['splitting bars'], 'sheet views': 7 }); assert.ok(r.counts.stirrups > 0);
});

test('every library section: closed solids, convex end caps (no triangle), volume = (outline − voids) × length', () => {
  const SX = W.PSBSections, lib = fs.readFileSync(path.join(APP, 'engine/pbd-library.js'), 'utf8');
  const names = [...new Set([...[...lib.matchAll(/^\s*'([^']+)'\s*:\s*\{/gm)].map(m => m[1]).filter(n => !(n in SX.LEGACY) && n !== 'Custom'), ...SX.ORDER_BOX, ...SX.ORDER_SLAB, ...SX.ORDER_MD])];
  assert.ok(names.length >= 80, `${names.length} sections`); let nVoid = 0;
  names.forEach(n => { const P = project(P0 => { P0.base.girder = n; }), G = V3.geom(P); assert.deepEqual(J(G.errors), [], n);
    const q = G.girders[0]; if (q.voids.length || q.kind !== 'i') { const w = 2 * Math.max(...q.half.map(p => p[0])) / 12; P.xs.bays = P.xs.bays.map(() => Math.max(w, 3)); }
    const r = RV.build(P, { tag: 'T', elev: 100 }); assert.ok(r.ok, `${n}: ${r.errors.join('; ')}`);
    V3.geom(P).girders.forEach(g => { const c = r.M.components.find(x => x.id === `S${g.s}_G${g.g}`);
      assert.equal(c.polys.length, g.voids.length ? 2 : 1, n); if (g.voids.length) nVoid++;
      c.polys.forEach(p => { assert.equal(R.meshCheck(p, { strict: true }).problems.length, 0, n); assert.equal(R.exportFaces(p).filter(f => f.length === 3).length, 0, `${n}: a cap was triangulated`); });
      const v = c.polys.reduce((a, p) => a + R.volume(p), 0) * 1728 / (g.x1 - g.x0), A = outlineArea(g);
      near(v / A, 1, g.voids.some(o => o.type === 'circle') ? 0.01 : 1e-9, `${n} volume / length vs area`); }); });
  assert.ok(nVoid > 0, 'voided sections tested');
});

test('2-span continuous, 15° skew: closure pour, diaphragms, barrier by its geometry; the mock Revit builder builds it with 0 FAILED', () => {
  const f = P0 => { P0.spans.lengths = [90, 110]; P0.spans.continuity = 'composite'; P0.xs.skews = [15, 15, 15]; P0.base.loads.diaph = [{ a: 30, P: 5 }]; };
  f.after = P0 => { P0.xs.dl.barL = Object.assign({}, P0.xs.dl.barL, { bMode: 'geom', bShape: 'poly', bPts: [[0, 0], [16, 0], [16, 3], [13.5, 10], [10, 42], [0, 42]] }); };
  const P = project(f), r = RV.build(P, { tag: 'PB1', elev: 100 }), G = V3.geom(P);
  assert.ok(r.ok, r.errors.join('; ')); assert.equal(r.counts.girders, 10); assert.equal(r.counts['closure pours'], 1); assert.ok(r.counts.diaphragms > 0, JSON.stringify(r.counts));
  const CP = r.M.components.find(c => c.id === 'CP1'), q = G.cont[0]; near(R.volume(CP.polys[0]), Math.hypot(q.xc - q.xa, q.zc - q.za) * q.t * (q.y1 - q.y0) / 1728, 1e-6, 'closure pour volume');
  const a = G.app.find(x => x.geo), B = r.M.components.find(c => c.name === 'Barrier left'), Lx = (G.xb(G.ns, 0) - G.xb(0, 0)) / 12;
  near(R.volume(B.polys[0]), Math.abs(R.area2(a.pts)) / 144 * Lx, 1e-6, 'barrier volume = area × length along the bridge');
  assert.equal(R.exportFaces(B.polys[0]).filter(t => t.length === 3).length, 0, 'barrier caps convex');
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) { console.log('       python3 not found: the mock build skipped'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psrvt-')), fn = path.join(dir, 'm.json'); fs.writeFileSync(fn, R.write(r.M));
  const x = spawnSync('python3', [path.join(ROOT, 'tools/revit/mock_revit.py'), fn], { encoding: 'utf8', maxBuffer: 64e6 }); assert.equal(x.status, 0, x.stdout.slice(-3000) + x.stderr);
  const log = x.stdout.split('---')[1]; assert.ok(!/FAILED/.test(log), log.slice(-2000));
  [`Made girders: 10`, 'Made deck: 1', 'Made appurtenances: 2', `Made diaphragms: ${r.counts.diaphragms + 1}`, `Made bearings: ${r.counts.bearings}`].forEach(t => assert.ok(log.includes(t), t + '\n' + log.slice(-1500)));
  fs.rmSync(dir, { recursive: true, force: true });
});

// REVX-R (2026-12-09, engineer's decision (c)): strands and mild reinforcement as hosted Rebar
test('rebar: every strand of every girder (the engine count), draped through its hold-down points, debonded in its mark; stirrups and splitting steel by hand', () => {
  const P = project(P0 => { P0.base.opt.stirAv = 0.40; P0.base.opt.splitAv = 0.31; }), r = RV.build(P, { tag: 'PB1', elev: 100 }), G = V3.geom(P);
  assert.ok(r.ok, r.errors.join('; ')); const bars = r.M.rebar;
  G.girders.forEach(q => { const part = `S${q.s}-G${q.g}`, inp = W.PSBDesign.cellInputs(P, q.k, q.g), Rq = W.PSBHoldDown.compute(inp), ss = Rq.ss;
    const st = bars.filter(b => b.partition === part && /-PS/.test(b.mark)); assert.equal(st.length, ss.Ntot, `${part} strands = N`);
    assert.ok(st.every(b => b.host === `S${q.s}_G${q.g}` && b.size === `${String(inp.str.size).replace(/\s*in$/, '')} in strand`), 'host and size');
    const h = st.filter(b => /-PS-H$/.test(b.mark)); assert.equal(h.length, ss.nh, `${part} draped`);
    if (ss.nh > 0) { const b = h[0], a = (+ss.hp.frac) * (+inp.L);   // three pieces: end -> hold-down -> hold-down -> end; the hold-downs a from each ℄ bearing
      assert.equal(b.segs.length, 3); near(b.segs[0].b[0] - q.xa / 12, a, 1e-6, 'hold-down 1'); near(q.xb / 12 - b.segs[1].b[0], a, 1e-6, 'hold-down 2');
      near(b.segs[0].a[0], q.x0 / 12, 1e-9, 'strand starts at the girder end'); near(b.segs[2].b[0], q.x1 / 12, 1e-9, 'and ends at the other'); }
    ss.rows.filter(rw => rw.nd > 0 && rw.dbnd > 0).forEach(rw => assert.ok(st.some(b => b.mark.endsWith(`-PS-D${Math.round(rw.dbnd * 100) / 100}`)), `${part} debonded ${rw.dbnd} ft`));
    // stirrups: u = 3 in, then s_end within endZoneLen × L of each end, s_int between, to Lin − 3 in (the 3D view's loop)
    const op = inp.opt, Lin = Math.abs(q.xb - q.xa), eL = op.endZoneLen * inp.L * 12; let n = 0; for (let u = 3; u <= Lin - 3; u += (u <= eL || u >= Lin - eL) ? +op.sEnd : +op.sInt) n++;
    const sv = bars.filter(b => b.partition === part && /-V$/.test(b.mark)); assert.equal(sv.length, n, `${part} stirrups`); assert.ok(sv.every(b => b.size === '#4'), 'A_v 0.40 / 2 = 0.20: #4');
    const sp = bars.filter(b => b.partition === part && /-Z$/.test(b.mark)); assert.equal(sp.length, 2 * Math.min(40, Math.round(op.splitN)), `${part} splitting legs`); assert.ok(sp.every(b => b.size === '#5'), '0.31: #5'); });
  assert.ok(r.warnings.some(w => /stirrups #4/.test(w) && /splitting steel #5/.test(w)), 'sizes stated');
  assert.equal(RV.build(P, { tag: 'PB1', elev: 100, rebar: false }).M.rebar.length, 0, 'rebar: false');
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psrb-')), fn = path.join(dir, 'm.json'); fs.writeFileSync(fn, R.write(r.M));
  const x = spawnSync('python3', [path.join(ROOT, 'tools/revit/mock_revit.py'), fn], { encoding: 'utf8', maxBuffer: 64e6 }); assert.equal(x.status, 0, x.stdout.slice(-3000) + x.stderr);
  const log = x.stdout.split('---')[1]; assert.ok(!/FAILED/.test(log), log.slice(-2500));
  assert.match(log, /Created rebar bar type 0\.6 in strand/); assert.match(log, /Made rebar T1-V: \d+/); assert.match(log, /Made rebar T1-PS-H: \d+/);
  fs.rmSync(dir, { recursive: true, force: true });
});

// REVX-4 (2026-12-09, engineer's decision (e)): sheets: girder elevations with dimensions and strand-pattern / debond notes
test('sheets: grids on girder and skewed support lines, bearing and hold-down planes, one elevation per line with the strand notes; the mock builds them', () => {
  const f = P0 => { P0.spans.lengths = [90, 110]; P0.spans.continuity = 'composite'; P0.xs.skews = [15, 15, 15];
    P0.base.rows = [{ n: 10, y: 2, nd: 4, dbnd: 10 }, { n: 10, y: 4, nd: 2, dbnd: 0 }, { n: 8, y: 6 }]; };
  const P = project(f), r = RV.build(P, { tag: 'PB1', elev: 100 }), G = V3.geom(P), S = r.M.sheets;
  assert.ok(r.ok, r.errors.join('; ')); assert.ok(!r.warnings.some(w => /Sheets not added/.test(w)), r.warnings.join('; '));
  const nb = G.nb, gr = n => S.grids.find(q => q.name === n), pl = n => S.planes.find(q => q.name === n);
  assert.deepEqual(J(S.grids.map(q => q.name)), [...Array(nb)].map((_, i) => `G${i + 1}`).concat(['A1', 'P1', 'A2']));
  // P1 along the 15° skew: its two ends' X differ by tan 15° × their Y difference
  const p1 = gr('P1'); near((p1.b[0] - p1.a[0]) / -(p1.b[1] - p1.a[1]), Math.tan(15 * Math.PI / 180), 1e-3, 'P1 skew');
  for (let g = 1; g <= nb; g++) { const yg = -G.ys[g - 1];
    [['A1', 0], ['P1', 1], ['A2', 2]].forEach(([n, k]) => near(pl(`${n} G${g}`).a[0], G.xb(k, G.ys[g - 1]) / 12, 1e-4, `${n} G${g} at the CL bearing`));
    G.girders.filter(q => q.g === g).forEach(q => { const inp = W.PSBDesign.cellInputs(P, q.k, q.g), a = +inp.harp.frac * +inp.L;
      if (+inp.harp.n > 0) { near(pl(`HD1 S${q.s} G${g}`).a[0], q.xa / 12 + a, 1e-4, 'hold-down 1'); near(pl(`HD2 S${q.s} G${g}`).a[0], q.xb / 12 - a, 1e-4, 'hold-down 2'); } });
    const v = S.views.find(x => x.id === `E_G${g}`); assert.ok(v, `elevation G${g}`); near(v.o[1], yg - (g < nb ? (G.ys[g] - G.ys[g - 1]) / 2 : (G.ys[g - 1] - G.ys[g - 2]) / 2), 1e-4, 'cut half a bay right');
    assert.deepEqual(J(v.dims.find(d => d.name === 'spans').refs), [`A1 G${g}`, `P1 G${g}`, `A2 G${g}`]);
    const t = v.notes[0].text; assert.match(t, /Span 1, .*: 40 strands, 0\.6 in dia\./); assert.match(t, /Span 2/);
    assert.match(t, /Row at 2 in: 10 straight, 4 of them debonded 10 ft/); assert.match(t, /Row at 4 in: 10 straight\n/, 'no debonded length: none debonded (as strandSys)');
    assert.match(t, /Draped: 12, at 60 in at the CL bearings and 8 in between the hold-downs, 36 ft \(0\.4 L\) from each CL bearing/); }
  assert.deepEqual(J(S.sheets.map(q => q.name)), ['Framing plan', 'Girder elevations', 'Typical section']);
  assert.equal(RV.build(P, { tag: 'PB1', elev: 100, sheets: false }).M.sheets, undefined, 'sheets: false');
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pssh-')), fn = path.join(dir, 'm.json'); fs.writeFileSync(fn, R.write(r.M));
  const x = spawnSync('python3', [path.join(ROOT, 'tools/revit/mock_revit.py'), fn], { encoding: 'utf8', maxBuffer: 64e6 }); assert.equal(x.status, 0, x.stdout.slice(-3000) + x.stderr);
  const log = x.stdout.split('---')[1]; assert.ok(!/FAILED/.test(log), log.slice(-2500));
  [`Made text notes: ${nb}`, `Made sheets: `].forEach(t => assert.ok(log.includes(t), t + '\n' + log.slice(-1500)));
  fs.rmSync(dir, { recursive: true, force: true });
});

// DKG (2026-12-09): placed by Bridge Geometry's deck geometry (P.deckGeo; engine/deckgeo.js over shared/deck-geometry.js)
const zOfDG = (t, w) => 100 + 0.02 * t - 0.02 * Math.abs(w);
function deckPayload(P, Rc) {   // the test deck: due East (or a curve of radius Rc to the left), +2 % profile, 2 % crown, every 5 ft
  const ys = [0]; P.xs.bays.forEach(b => ys.push(ys[ys.length - 1] + +b)); const c = ys[ys.length - 1] / 2, gw = ys.map(y => y - c), eL = -c - +P.xs.ohL, eR = c + +P.xs.ohR;
  const pos = (t, w) => Rc ? [1000 + (Rc - w) * Math.sin(t / Rc), 5000 + Rc - (Rc - w) * Math.cos(t / Rc)] : [1000 + t, 5000 - w]; let t0 = 0;
  const S = P.spans.lengths.map(Number).map((L, k) => { const cols = [eL, ...gw, eR], n = Math.ceil(L / 5), pts = [];
    for (let r = 0; r <= n; r++) cols.forEach(w => { const t = t0 + L * r / n, q = pos(t, w); pts.push([q[0], q[1], zOfDG(t, w)]); });
    t0 += L; return { from: `S${k}`, to: `S${k + 1}`, girders: gw, edges: [eL, eR], crown: [0, 0, 0], cols, gi: gw.map((_, i) => i + 1), n, L: gw.map(() => L), pts, seats: gw.map(() => [null, null]) }; });
  return { pl: { _schema: 'bridge-deck-geometry', schemaVersion: 1, producer: 'Bridge Geometry', producedAt: '2026-12-09T12:00:00.000Z', units: { plan: 'ft', elev: 'ft', offset: 'ft', depth: 'in', skew: 'deg' }, supports: [], spans: S }, gw };
}
test('placed by Bridge Geometry: deck on the surface, girders level across and following the profile at their line, strands along; place:false and no field flat as before', () => {
  const P = project(), G = V3.geom(P), { pl, gw } = deckPayload(P, 0); P.deckGeo = W.PSBDeckGeo.record(pl, 'test');
  const r = RV.build(P, { tag: 'PB1' }); assert.ok(r.ok, r.errors.join('; ')); assert.equal(r.placed, 'geometry');
  const o = r.M.project.frame; assert.deepEqual(J([o.x0, o.y0]), [1000, 5000], 'origin: the first deck point, rounded to 100 ft');
  const L = +P.spans.lengths[0], D = r.M.components.find(c => c.id === 'DECK');
  near(Math.max(...D.polys[0].v.map(v => v[2])), zOfDG(L, 0), 1e-9, 'deck top: the crown at the far bearing line');
  near(Math.min(...D.polys[0].v.filter(v => Math.abs(v[0] + o.x0 - 1000) < 1e-9).map(v => v[2])), zOfDG(0, gw[0] - +P.xs.ohL) - G.deck.tsT / 12, 1e-9, 'deck soffit at the left edge, Abut. 1');
  G.girders.forEach(q => { const c = r.M.components.find(x => x.id === `S${q.s}_G${q.g}`), v = c.polys.flatMap(p => p.v), w0 = gw[q.g - 1], oh = (q.xa - q.x0) / 12;
    near(Math.max(...v.map(p => p[2])), zOfDG(L + oh, w0) - (G.deck.yTop - q.yTop) / 12, 1e-9, `${c.id} top at its far end (the deck at its line less slab and haunch)`);
    near(Math.min(...v.map(p => p[2])), zOfDG(-oh, w0) - (G.deck.yTop - q.yBot) / 12, 1e-9, `${c.id} soffit at its near end`);
    // level across: at each station the top's two edges at the same z (a cross slope of 2 % would put them 0.02 × the top width apart)
    const tAt = p => p[0] + o.x0 - 1000, st = [...new Set(v.map(p => Math.round(tAt(p) * 1e6) / 1e6))];
    st.slice(0, 4).forEach(t => { const at = v.filter(p => Math.abs(tAt(p) - t) < 1e-6), zt = Math.max(...at.map(p => p[2])), ws = at.filter(p => Math.abs(p[2] - zt) < 1e-9).map(p => 5000 - (p[1] + o.y0));
      near(Math.max(...ws) - Math.min(...ws), q.top / 12, 1e-6, `${c.id} at t = ${t}: the top level across its width`); });
    near(Math.abs(c.polys.reduce((a, p) => a + R.volume(p), 0)), outlineArea(q) * (q.x1 - q.x0) / 1728, 1e-6, `${c.id} volume (a straight bridge: as flat)`); });
  // a straight strand on this straight +2 % deck: cut at every grid step, the pieces collinear again: one piece, rising 2 %
  const sb = r.M.rebar.find(b => /-PS$/.test(b.mark)); assert.equal(sb.segs.length, 1);
  const a0 = sb.segs[0].a, b1 = sb.segs[sb.segs.length - 1].b; near((b1[2] - a0[2]) / (b1[0] - a0[0]), 0.02, 1e-9, 'strand follows the +2 % profile');
  // place:false, and a project without the field: the flat file exactly
  const P0 = project(), f0 = R.write(RV.build(P0, { tag: 'PB1', elev: 250 }).M), f1 = RV.build(P, { tag: 'PB1', elev: 250, place: false });
  assert.equal(f1.placed, 'flat'); assert.equal(R.write(f1.M), f0, 'place:false = the flat file of the same project without deck geometry');
  assert.match(RV.build(P, { tag: 'PB1', place: false }).errors.join(), /elevation/, 'flat still needs the elevation');
  const bad = J(P); bad.deckGeo.spans.push(bad.deckGeo.spans[0]); const rb = RV.build(bad, { tag: 'PB1', elev: 250 }); assert.equal(rb.placed, 'flat'); assert.ok(rb.warnings.some(w => /does not match this model/.test(w)));
});

test('placed on a 600 ft curve, 2 spans continuous with diaphragms and a barrier by its geometry: every solid passes; one elevation per span; the mock builds it with 0 FAILED', () => {
  const f = P0 => { P0.spans.lengths = [90, 110]; P0.spans.continuity = 'composite'; P0.base.loads.diaph = [{ a: 30, P: 5 }]; };
  f.after = P0 => { P0.xs.dl.barL = Object.assign({}, P0.xs.dl.barL, { bMode: 'geom', bShape: 'poly', bPts: [[0, 0], [16, 0], [16, 3], [13.5, 10], [10, 42], [0, 42]] }); };
  const P = project(f), G = V3.geom(P); P.deckGeo = W.PSBDeckGeo.record(deckPayload(P, 600).pl, 'test');
  const r = RV.build(P, { tag: 'PB1' }); assert.ok(r.ok, r.errors.join('; ')); assert.equal(r.placed, 'geometry'); assert.equal(r.counts['closure pours'], 1);
  r.M.components.filter(c => c.material === 'concrete').forEach(c => c.polys.forEach(p => assert.equal(R.meshCheck(p, { strict: true }).problems.length, 0, c.id)));
  const sc = r.M.rebar.find(b => /-PS$/.test(b.mark)); assert.ok(sc.segs.length > 10, `a straight strand on the curve: ${sc.segs.length} pieces (every grid step)`);
  const ev = r.M.sheets.views.filter(v => /^E_G/.test(v.id)).map(v => v.id); assert.equal(ev.length, G.nb * 2); assert.ok(ev.includes('E_G1_S1') && ev.includes(`E_G${G.nb}_S2`));
  const py = spawnSync('python3', ['--version']); if (py.status !== 0) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psdg-')), fn = path.join(dir, 'm.json'); fs.writeFileSync(fn, R.write(r.M));
  const x = spawnSync('python3', [path.join(ROOT, 'tools/revit/mock_revit.py'), fn], { encoding: 'utf8', maxBuffer: 64e6 }); assert.equal(x.status, 0, x.stdout.slice(-3000) + x.stderr);
  const log = x.stdout.split('---')[1]; assert.ok(!/FAILED/.test(log), log.slice(-2500));
  ['Made girders: 10', 'Made deck: 1', `Made text notes: ${G.nb * 2}`, 'Made sheets: '].forEach(t => assert.ok(log.includes(t), t + '\n' + log.slice(-1500)));
  fs.rmSync(dir, { recursive: true, force: true });
});
