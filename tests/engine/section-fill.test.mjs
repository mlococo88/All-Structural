// shared/section-fill.js (window.SharedSectionFill; PSFIL 2026-12-10: the section-fill stipple moved here unchanged from the Steel Bridge
//   app's engine/drawings.js and PS Bridge's ui/fills.js). Display and export only: no computed engineering value. Checks:
//   1. inPoly: inside / outside a square and an L, either way round.
//   2. hsh: deterministic, in [0, 1), pinned values (the stipple's placement must not drift: the DXFs are hashed elsewhere).
//   3. stipple: no holes = holes [] = the old steel call stipple(D, l, P); every element wholly inside the region and outside the holes;
//      every element a background entity on layer l; the pinned counts for a 60 x 40 box at D.k = 12.
// The byte-identical proof of the move (PR): 48 sheet DXFs (steel: the default project and an 11-girder bridge; PS: a new project, a
//   two-span bridge, a box beam and a voided slab; paper D and B; off / color / hatch / both) hashed the same before and after.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
const S = loadShared('section-fill.js').SharedSectionFill;
const rec = k => { const E = []; return { k, E, pline: (l, pts, closed, lt, o) => E.push({ t: 'PL', l, pts, closed, bg: !!(o && o.bg) }), circle: (l, x, y, r, o) => E.push({ t: 'C', l, x, y, r, bg: !!(o && o.bg) }) }; };
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

test('section-fill 1: inPoly', () => {
  const Q = box(0, 0, 10, 10), L = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]];
  assert.equal(S.inPoly(5, 5, Q), true); assert.equal(S.inPoly(5, 5, Q.slice().reverse()), true);
  assert.equal(S.inPoly(11, 5, Q), false); assert.equal(S.inPoly(-1, 5, Q), false);
  assert.equal(S.inPoly(2, 8, L), true); assert.equal(S.inPoly(8, 8, L), false); assert.equal(S.inPoly(8, 2, L), true);
});

test('section-fill 2: hsh is deterministic and in [0, 1)', () => {
  for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) for (let n = 1; n < 6; n++) { const h = S.hsh(i, j, n); assert.ok(h >= 0 && h < 1); assert.equal(h, S.hsh(i, j, n)); }
  assert.equal(S.hsh(0, 0, 0), 0);
  assert.equal(S.hsh(1, 2, 3), 0.3976792402099818); assert.equal(S.hsh(7, -4, 5), 0.9369613190647215);   // pinned
  assert.notEqual(S.hsh(1, 2, 3), S.hsh(2, 1, 3));
});

test('section-fill 3: stipple with and without holes', () => {
  const O = box(0, 0, 60, 40), Hh = box(20, 10, 40, 30);
  const a = rec(12), b = rec(12), c = rec(12);
  S.stipple(a, 'L', O); S.stipple(b, 'L', O, []); S.stipple(c, 'L', O, [Hh]);
  assert.deepEqual(JSON.parse(JSON.stringify(a.E)), JSON.parse(JSON.stringify(b.E)), 'no holes = holes []');
  assert.ok(a.E.length > 0 && a.E.every(e => e.bg && e.l === 'L'));
  const pts = e => e.t === 'PL' ? e.pts : [[e.x - e.r, e.y - e.r], [e.x + e.r, e.y - e.r], [e.x + e.r, e.y + e.r], [e.x - e.r, e.y + e.r]];
  for (const e of c.E) for (const q of pts(e)) { assert.ok(S.inPoly(q[0], q[1], O)); assert.ok(!S.inPoly(q[0], q[1], Hh), 'outside the hole'); }
  assert.ok(c.E.length < a.E.length);
  // c is a with the elements touching the hole taken out, in the same order
  const key = e => JSON.stringify(e), inC = new Set(c.E.map(key));
  assert.deepEqual(a.E.filter(e => inC.has(key(e))).map(key), c.E.map(key));
  const n = E => [E.filter(e => e.t === 'C').length, E.filter(e => e.t === 'PL').length];
  assert.deepEqual(n(a.E), PIN.full); assert.deepEqual(n(c.E), PIN.hole);
});
const PIN = { full: [1800, 485], hole: [1501, 391] };   // [dots, triangles] at D.k = 12 (0.96 in cells: 63 x 42 cells)
