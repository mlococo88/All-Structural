// DKG (2026-12-09): the PS Bridge app as a second receiver of Bridge Geometry's deck geometry (apps/ps-bridge/engine/deckgeo.js,
// window.PSBDeckGeo, over shared/deck-geometry.js; HANDOFF.md §4.18). Geometry only; no design result changes. Checks:
//   check(): the default project (1 span 120 ft, 5 girders at 9 ft, overhangs as the project) against a matching hand-made payload: no
//     error, no warning; the span count, girder count and units refused; a length and spacing difference listed; the deck thickness row
//     as the 3D view draws it (largest total / structural of the girder types); the haunch row;
//   record() keeps the spans; the project file keeps deckGeo through export / import, and a project without it is unchanged;
//   placer(): the deck surface at Bridge Geometry's grid (a test surface z = 100 + 0.02 t − 0.02 |w|): G1 and G5 at their own w, a point
//     between them on the bilinear surface; the structural slab top wsIn below where the deck has a separate wearing thickness; null
//     without the field or when the spans do not match.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const DG = W.PSBDeckGeo, M = W.PSBModel, V3 = W.PSB3DUI;
const J = o => JSON.parse(JSON.stringify(o)), near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
function project(f) { const P0 = M.newProject(); if (f) f(P0); P0.types = W.PSBBridge.newTypes(P0); P0.xs.dl = W.PSBBridgeDL.defaults(P0); return M.importJSON(M.exportJSON(P0)).project; }

const E0 = 1000, N0 = 5000, zOf = (t, w) => 100 + 0.02 * t - 0.02 * Math.abs(w);
function payload(spans, gw, eL, eR) {
  let t0 = 0;
  const S = spans.map((L, k) => { const cols = [eL, ...gw, eR].sort((a, b) => a - b).filter((w, i, a) => !i || w > a[i - 1]), n = Math.ceil(L / 5), pts = [];
    for (let r = 0; r <= n; r++) cols.forEach(w => { const t = t0 + L * r / n; pts.push([E0 + t, N0 - w, zOf(t, w)]); });
    const s = { from: `S${k} brg`, to: `S${k + 1} brg`, girders: gw.slice(), edges: [eL, eR], crown: [0, 0, 0], cols, gi: gw.map(w => cols.indexOf(w)), n, L: gw.map(() => L), pts, seats: gw.map(() => [null, null]) };
    t0 += L; return s; });
  return { _schema: 'bridge-deck-geometry', schemaVersion: 1, producer: 'Bridge Geometry', producerFile: 'Bridge Geometry.html', producedAt: '2026-12-09T12:00:00.000Z',
    project: { name: 'Test', bridgeId: '' }, units: { plan: 'ft', elev: 'ft', offset: 'ft', depth: 'in', skew: 'deg' }, notes: ['n'], coords: { x: 'Easting', y: 'Northing' },
    supports: spans.concat([0]).map((_, i) => ({ name: `S${i}`, sta: 0, skew: 0 })), depths: { slab: 8, minHaunch: 2 }, spans: S };
}
const geo = P => { const ys = [0]; P.xs.bays.forEach(b => ys.push(ys[ys.length - 1] + +b)); const c = ys[ys.length - 1] / 2; return { gw: ys.map(y => y - c), eL: -c - +P.xs.ohL, eR: c + +P.xs.ohR }; };

test('check(): the default project and a matching payload; counts and units refused; differences listed; the deck rows', () => {
  const P = project(), g = geo(P), L = P.spans.lengths.map(Number), pl = payload(L, g.gw, g.eL, g.eR), c = DG.check(pl, P), G = V3.geom(P);
  assert.deepEqual(J(c.err), []); assert.deepEqual(J(c.warn), [], c.warn.join(' | ')); assert.equal(DG.RX, 'psbridge'); assert.equal(DG.CH, 'deckGeometry');
  const row = n => c.rows.find(r => r[0] === n);
  assert.equal(row('Deck thickness (in)')[1], `${G.deck.tsT.toFixed(2)} total, ${G.deck.ts.toFixed(2)} structural`, 'as the 3D view draws it');
  assert.equal(row('Haunch (in)')[1], Math.max(...G.girders.map(q => q.th)).toFixed(2));
  assert.match(DG.check(payload(L.concat([100]), g.gw, g.eL, g.eR), P).err.join(), /Span count/);
  assert.match(DG.check(payload(L, g.gw.slice(1), g.eL, g.eR), P).err.join(), /4 girders in Bridge Geometry, 5 here/);
  const gw2 = g.gw.slice(); gw2[1] += 0.5; const w = DG.check(payload([L[0] + 0.5], gw2, g.eL, g.eR), P).warn.join(' ');
  assert.match(w, /Span 1: .*0\.50 ft different/); assert.match(w, /bay G1-G2: /);
  const u = payload(L, g.gw, g.eL, g.eR); u.units.elev = 'm'; assert.match(DG.check(u, P).err.join(), /elev must be ft/);
});

test('record(): stored with its source; the project file keeps it; a project without it is byte-identical through the file', () => {
  const P = project(), g = geo(P), pl = payload(P.spans.lengths.map(Number), g.gw, g.eL, g.eR), t0 = M.exportJSON(P);
  assert.equal(M.exportJSON(M.importJSON(t0).project), t0, 'no deckGeo: unchanged');
  P.deckGeo = DG.record(pl, 'test'); assert.equal(P.deckGeo.use, true); assert.equal(P.deckGeo.source.via, 'test'); assert.equal(P.deckGeo.spans[0].pts.length, pl.spans[0].pts.length);
  const r = M.importJSON(M.exportJSON(P)); assert.ok(r.ok); assert.deepEqual(J(r.project.deckGeo), J(P.deckGeo)); assert.equal(r.warnings.filter(x => x.path === 'deckGeo').length, 0);
  const bad = J(P); bad.deckGeo = { use: true }; assert.equal(M.importJSON(JSON.stringify(bad)).warnings.filter(x => x.path === 'deckGeo').length, 1, 'unreadable: a warning, flat');
});

test('placer(): the deck at Bridge Geometry grid; girders at their own w; the structural slab top wsIn below; null without a match', () => {
  const P = project(P0 => { P0.base.tsSeparate = true; P0.base.tsDL = +P0.base.ts + 0.5; }), g = geo(P), L = P.spans.lengths.map(Number), G = V3.geom(P);
  P.deckGeo = DG.record(payload(L, g.gw, g.eL, g.eR), 'test');
  const PL = DG.placer(P, G, P.deckGeo); assert.ok(PL); near(PL.wsIn, G.deck.tsT - G.deck.ts, 1e-12, 'wsIn'); near(PL.wsIn, 0.5, 1e-12, 'wsIn = 0.5 in');
  const X = q => G.xb(0, G.ys[q]) / 12 + 30, origin = PL.origin;
  [0, G.nb - 1].forEach(i => { const p = PL.map(X(i), G.ys[i], 0, { k: 's' }); near(p[2], zOf(30, g.gw[i]) - PL.wsIn / 12, 1e-9, `G${i + 1} deck`); near(p[0] + origin.x, E0 + 30, 1e-9, 'x'); near(p[1] + origin.y, N0 - g.gw[i], 1e-9, 'y'); });
  const ym = (G.ys[0] + G.ys[1]) / 2, pm = PL.map(30, ym, 0, { k: 's' }); near(pm[2] + PL.wsIn / 12, zOf(30, (g.gw[0] + g.gw[1]) / 2), 1e-9, 'between G1 and G2 (linear in w there)');
  near(PL.map(30, G.ys[2], -1, { k: 'g', i: 2 })[2], zOf(30, g.gw[2]) - PL.wsIn / 12 - 1, 1e-9, 'girder mode, 1 ft below');
  assert.equal(DG.placer(P, G, null), null); assert.equal(DG.placer(P, G, Object.assign({}, P.deckGeo, { use: false })), null);
  assert.equal(DG.placer(P, G, DG.record(payload(L.concat([90]), g.gw, g.eL, g.eR), 't')), null, 'span count differs: flat');
});
