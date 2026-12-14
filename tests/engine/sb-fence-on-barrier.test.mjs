// FOB (2026-11-24, engineer: "a fence or railing on top of the concrete barrier … the renderings … show it as basically embedded in the
// concrete"): apps/steel-bridge/engine/drawings.js appOf, the base y0 of a railing or fence drawn over a barrier or a curb is the top of
// that barrier (the schematic outline SBDDrawings.BAR_SCH, w × 34 in) or curb; elsewhere the deck / sidewalk surface as before. Display
// only: the loads (every line load's id, x, w and category) are the same with and without a fence position on the barrier.
// Hand checks (sidewalk 8 in, barrier w = 1.5 ft = 18 in, flat top over 0.42 × 18 = 7.56 in):
//   fence 0.5 ft = 6 in from the edge: on the flat top, y0 = 8 + 34 = 42 in (before: 8 in, the sidewalk top)
//   fence 1.2 ft = 14.4 in, right sidewalk 10 in: u/w = 0.8, on the face (0.62, 0.30)-(1, 0.12): g = 0.30 − 0.18 × 0.18/0.38 = 0.21474,
//     y0 = 10 + 0.21474 × 34 = 17.301 in (before: 10 in)
//   curb 12 x 10 in on an 8 in sidewalk, fence 0.4 ft: y0 = 8 + 10 = 18 in (before: 8 in); fence 3 ft (beyond the curb): 8 in (as before)
//   curb railing at 0.5 ft (on the curb): 18 in (as before)
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const ENG = f => path.join(ROOT, 'apps/steel-bridge/engine', f);
const W = loadShared('units.js', 'steps.js', 'lldf.js', 'dxf.js', 'section-fill.js', 'barrier.js', ENG('model.js'), ENG('owners.js'), ENG('sections.js'), ENG('lldf.js'), ENG('loads.js'), ENG('shear.js'),
  ENG('stiffeners.js'), ENG('flexure.js'), ENG('framing.js'), ENG('crossframes.js'), ENG('drawings.js'));
const M = W.SBDModel, DW = W.SBDDrawings, LD = W.SBDLoads, J = o => JSON.parse(JSON.stringify(o));
const base = () => J(M.defaultProject());
const items = P => DW.model(P).app.items;
const at = (P, k, sd) => items(P).find(a => a.k === k && a.sd === sd);
const loads = P => { const q = LD.fromModel(P, { girder: 0 }), R = LD.compute(q.b, q.p); assert.deepEqual(J(R.errors), []); return J(R.dead.per.map(L => [L.id, L.x, L.plf, L.cat])); };

test('topOf: the schematic outline (flat top 0.42 w, sloped face, toe 0.12 h); outside the outline null', () => {
  const o = DW.BAR_SCH.map(([f, g]) => [f * 18, g * 34]);
  assert.equal(DW.topOf(o, 0), 34); assert.equal(DW.topOf(o, 6), 34); assert.ok(Math.abs(DW.topOf(o, 14.4) - 0.2147368421 * 34) < 1e-9);
  assert.ok(Math.abs(DW.topOf(o, 18) - 0.12 * 34) < 1e-9); assert.equal(DW.topOf(o, 18.5), null); assert.equal(DW.topOf(o, -0.5), null);
});

test('barrier edges: a sidewalk fence over the barrier stands on its top; loads unchanged', () => {
  const P = base(); P.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 0.5 }; P.xs.sidewalks.R = { w: 5, t: 10, fence: 0.04, fenceX: 1.2 }; P.xs.sidewalks.ped = 75;
  assert.equal(at(P, 'fence', 'L').y0, 42); assert.ok(Math.abs(at(P, 'fence', 'R').y0 - 17.30105263) < 1e-6, at(P, 'fence', 'R').y0);
  assert.equal(at(P, 'bar', 'L').y0, 8); assert.equal(at(P, 'bar', 'L').h, 34);
  const Q = J(P); Q.xs.sidewalks.L.fenceX = 3; Q.xs.sidewalks.R.fenceX = 3;   // beyond the barrier: the sidewalk top, as before
  assert.equal(at(Q, 'fence', 'L').y0, 8); assert.equal(at(Q, 'fence', 'R').y0, 10);
  // the fence position does not move any load other than the fence itself (its x is the entered one either way)
  const a = loads(P), b = loads(Q); assert.deepEqual(a.filter(r => !/^fence/.test(r[0])), b.filter(r => !/^fence/.test(r[0])));
});

test('curb edges: a sidewalk fence over the curb on its top; the curb railing on the curb as before', () => {
  const P = base(); ['L', 'R'].forEach(s => { P.xs.edges[s] = { ...P.xs.edges[s], type: 'curb', cw: 12, ch: 10, rw: 0.05, rp: 0.5 }; });
  P.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 0.4 }; P.xs.sidewalks.R = { w: 6, t: 8, fence: 0.05, fenceX: 3 }; P.xs.sidewalks.ped = 75;
  assert.equal(at(P, 'fence', 'L').y0, 18); assert.equal(at(P, 'fence', 'R').y0, 8);
  assert.equal(at(P, 'rail', 'L').y0, 18); assert.equal(at(P, 'rail', 'R').y0, 18);
  const Q = J(P); Q.xs.edges.L.rp = 2; assert.equal(at(Q, 'rail', 'L').y0, 8);   // a railing beyond the curb: the sidewalk top
});

test('the built-in project (no fence) has the same appurtenance items as before FOB', () => {
  assert.deepEqual(J(items(base()).map(a => [a.k, a.sd, a.x0, a.x1, a.y0, a.h])), [['bar', 'L', 0, 1.5, 0, 34], ['bar', 'R', 43, 44.5, 0, 34], ['ws', null, 1.5, 43, 0, 0]]);
});

// GEOM (2026-11-24, engineer: draw a Geometry-mode barrier with its actual profile in every renderer): the barrier item carries its outline
// (shared/barrier.js G.pts) and height; the fence stands on that outline's top. Hand checks: left rectangle 12 × 42 in on an 8 in sidewalk,
// fence at 0.5 ft = 6 in: 8 + 42 = 50 in; right polygon (0,0) (16,0) (16,3) (9,10) (7,36) (0,36), fence at 0.25 ft = 3 in (top 0..7 in at
// 36 in): 8 + 36 = 44 in; at 0.7 ft = 8.4 in, on the face (9,10)-(7,36): y = 10 + 26 × (9 − 8.4)/2 = 17.8 in, 8 + 17.8 = 25.8 in.
test('Geometry-mode barriers: drawn with their own outline; the fence on its top; an entered barrier as before', () => {
  const P = base(); P.xs.edges.L = { ...P.xs.edges.L, bMode: 'geom', bShape: 'rect', bDims: { b: 12, h: 42 } };
  P.xs.edges.R = { ...P.xs.edges.R, bMode: 'geom', bShape: 'poly', bPts: [[0, 0], [16, 0], [16, 3], [9, 10], [7, 36], [0, 36]] };
  P.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 0.5 }; P.xs.sidewalks.R = { w: 6, t: 8, fence: 0.05, fenceX: 0.25 }; P.xs.sidewalks.ped = 75;
  const bL = at(P, 'bar', 'L'), bR = at(P, 'bar', 'R');
  assert.ok(bL.geo && bR.geo && !bL.sch); assert.equal(bL.h, 42); assert.equal(bR.h, 36);
  assert.deepEqual(J(bL.pts), [[0, 0], [12, 0], [12, 42], [0, 42]]); assert.deepEqual(J(DW.barPts(bR))[2], [44.5 - 16 / 12, 8 + 3]);
  assert.equal(at(P, 'fence', 'L').y0, 50); assert.equal(at(P, 'fence', 'R').y0, 44);
  const Q = J(P); Q.xs.sidewalks.R.fenceX = 0.7; assert.ok(Math.abs(at(Q, 'fence', 'R').y0 - 25.8) < 1e-9, at(Q, 'fence', 'R').y0);
  const E = base(); E.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 0.5 }; const bE = at(E, 'bar', 'L'); assert.ok(bE.sch && !bE.geo && !bE.pts && bE.h === 34);
  // the DXF section draws the outline on S-DECK-BARR
  const D = W.SharedDxf.drawing({ prefix: 'S-' }); DW.section(DW.model(P), D); const pl = D.E.filter(e => e.t === 'PL' && D.L[e.l] && /DECK-BARR/.test(D.L[e.l].name || e.l));
  assert.ok(pl.length >= 2, 'barrier outlines'); assert.ok(pl.some(e => e.pts.length === 6) && pl.some(e => e.pts.length === 4), 'the polygon (6 points) and the rectangle (4 points)');
});

// SBFNC (2026-12-03, engineer's screenshot: a fence on the barrier made the typical section "very messy"): on the deck-edge chain over a
// barrier with a fence, the extension lines ran from the deck top up through the barrier and along the fence, the small runs' texts and
// leader arrowheads sat on the chain's arrowheads, and the barrier callout's arrow landed on the fence's foot. Checks, sheet scale (as
// SBDSheets / SBDDrawings.all) and the Summary figure's scale, for fence-on-barrier fixtures (scheme, geometry, the engineer's case, curb):
//  1. no extension line of a dimension crosses or runs along a barrier outline (DECK-BARR) or a fence / railing line (DECK-RAIL);
//  2. no dimension text overlaps another text or an arrowhead (of a dimension or a leader);
//  3. no callout leader crosses or touches a fence / railing line (other than its own callout's, which points at the fence's top).
import { textBoxes } from './overlap.mjs';
const fobCases = () => {
  const A = base(); A.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 0.5 }; A.xs.sidewalks.R = { w: 5, t: 10, fence: 0.04, fenceX: 1.2 }; A.xs.sidewalks.ped = 75;
  const Gm = base(); Gm.xs.edges.L = { ...Gm.xs.edges.L, bMode: 'geom', bShape: 'rect', bDims: { b: 12, h: 42 } };
  Gm.xs.edges.R = { ...Gm.xs.edges.R, bMode: 'geom', bShape: 'poly', bPts: [[0, 0], [16, 0], [16, 3], [9, 10], [7, 36], [0, 36]] };
  Gm.xs.sidewalks.L = { w: 6, t: 8, fence: 0.05, fenceX: 0.5 }; Gm.xs.sidewalks.R = { w: 6, t: 8, fence: 0.05, fenceX: 0.25 }; Gm.xs.sidewalks.ped = 75;
  const E = base(); E.xs.edges.L = { ...E.xs.edges.L, bMode: 'geom', bShape: 'poly', bPts: [[0, 0], [14, 0], [14, 3], [9, 10], [6, 32], [0, 32]] };
  E.xs.sidewalks.L = { w: 7.1667, t: 8, fence: 0.05, fenceX: 0.5 }; E.xs.sidewalks.ped = 75;
  return [['scheme barriers', A], ['geometry barriers', Gm], ["engineer's case", E]];
};
const segX = ([a, b], [c, d], eps) => {   // the segments cross, touch or overlap (collinear) beyond eps
  const cr = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, M = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1;
  const d1 = cr(a, b, c) / L, d2 = cr(a, b, d) / L, d3 = cr(c, d, a) / M, d4 = cr(c, d, b) / M;
  const onSeg = (p, q, r) => Math.abs(cr(p, q, r)) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1) <= eps && Math.min(p[0], q[0]) - eps <= r[0] && r[0] <= Math.max(p[0], q[0]) + eps && Math.min(p[1], q[1]) - eps <= r[1] && r[1] <= Math.max(p[1], q[1]) + eps;
  if (Math.abs(d1) <= eps && Math.abs(d2) <= eps) { const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]; return Math.min(Math.max(t(c), t(d)), L) - Math.max(Math.min(t(c), t(d)), 0) > eps; }
  if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) return true;
  return onSeg(a, b, c) || onSeg(a, b, d) || onSeg(c, d, a) || onSeg(c, d, b);
};
const triBox = (T, B) => { for (const P of [T, B]) for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], nx = q[1] - p[1], ny = p[0] - q[0], L = Math.hypot(nx, ny); if (!L) continue;
  const pr = Q => Q.map(v => (v[0] * nx + v[1] * ny) / L), a = pr(T), b = pr(B); if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) <= 0.02 * L / L * 1e-9) return false; } return true; };
test('SBFNC: fence on the barrier, typical section: no extension line through the barrier or fence, no dimension text over a text or an arrowhead, no leader on the fence', () => {
  const bad = []; let n = 0;
  for (const [name, P] of fobCases()) { const G = DW.model(P);
    const wIn = (G.ys[G.nb - 1] + G.deck.ohL + G.deck.ohR) * 12;
    for (const [w, k] of [['sheet', null], ['Summary', DW.scaleFor(wIn * 1.3, 10)]]) {
      const D = W.SharedDxf.drawing({ prefix: 'S-', fmt: W.SharedDxf.fmtFtIn16, close: true, dimArrows: true }); DW.section(G, D, k ? { k } : {}); const h = D.h, eps = 1e-6 * D.k;
      const obj = D.E.filter(e => /DECK-BARR|DECK-RAIL/.test(e.l)).flatMap(e => e.t === 'LINE' ? [{ e, s: e.pts }] : e.t === 'PL' ? e.pts.map((p, i) => ({ e, s: [p, e.pts[(i + 1) % e.pts.length]] })) : []);
      const rails = obj.filter(o => /DECK-RAIL/.test(o.e.l));
      const dims = D.E.filter(e => e.t === 'DIM'), geo = dims.map(d => W.SharedDxf.dimGeo(d));
      geo.forEach((g, i) => g.g.filter(q => q.t === 'LINE').slice(0, 2).forEach(x => obj.forEach(o => { if (segX(x.pts, o.s, eps)) bad.push(`${name} ${w}: extension line of "${dims[i].s}" at x ${x.pts[0][0].toFixed(1)} crosses ${o.e.l}`); })));
      const TB = textBoxes(D, W.SharedDxf), isDimTxt = b => D.E[b.src].t === 'DIM' || /DIMS/.test(D.E[b.src].l);
      const arrows = [...D.E.filter(e => e.t === 'SOLID' && e.op), ...geo.flatMap(g => g.g.filter(q => q.t === 'SOLID'))];
      TB.filter(isDimTxt).forEach(b => { TB.forEach(c => { if (c !== b && c.src !== b.src && triBox(b.poly, c.poly)) bad.push(`${name} ${w}: dimension text "${b.s}" over "${c.s}"`); });
        arrows.forEach(a => { if (triBox(a.pts, b.poly)) bad.push(`${name} ${w}: dimension text "${b.s}" over an arrowhead at (${a.pts[0].map(v => v.toFixed(1))})`); }); });
      // leaders: annotation lines (ANNO-TEXT) other than the fence's own callout (its tip on the fence's top end)
      D.E.filter(e => e.t === 'LINE' && /ANNO-TEXT/.test(e.l)).forEach(e => rails.forEach(o => { const ys = o.e.pts.map(q => q[1]), xs = o.e.pts.map(q => q[0]), yT = Math.max(...ys), tl = 1e-6 * D.k;   // FENCE (2026-12-14): the tip on the item's top (a post's flat top, was a line's top end)
        if (e.pts.some(p => Math.abs(p[1] - yT) < tl && p[0] >= Math.min(...xs) - tl && p[0] <= Math.max(...xs) + tl)) return; if (segX(e.pts, o.s, eps)) bad.push(`${name} ${w}: a leader (${e.pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" - ")}) crosses or touches the fence / railing (${o.s.map(p => p.map(v => v.toFixed(1)).join(",")).join(" - ")})`); }));
      n++; } }
  assert.deepEqual([...new Set(bad)], [], [...new Set(bad)].slice(0, 25).join('\n')); assert.equal(n, 6);
});
