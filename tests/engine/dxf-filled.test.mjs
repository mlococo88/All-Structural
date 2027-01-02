// shared/dxf.js, 2027-01-02 (Concrete Column Design): a layer's line width in the preview, and a filled shape of several opaque SOLIDs drawn as one polygon.
// Both are opt-in: a drawing that does not ask for them gives the same file and the same preview as before.
import assert from 'node:assert/strict';
import { test, loadShared } from './harness.mjs';

const S = loadShared('dxf.js').SharedDxf;
const draw = (w, o1, o2) => { const D = S.drawing({ prefix: 'T-' }); D.h = 1; D.k = 1; const a = D.layer('A', 1), b = D.layer('B', 3, undefined, w), f = D.layer('F', 9); D.line(a, 0, 0, 10, 0); D.solid(f, [[0, 1], [5, 1], [5, 2], [0, 2]], { opaque: true, ...o1 }); D.solid(f, [[5, 1], [10, 1], [10, 2], [5, 2]], { opaque: true, ...o2 }); D.line(b, 0, 3, 10, 3); D.circle(b, 5, 5, 1); return D; };
const widths = svg => [...svg.matchAll(/<(?:line|circle)[^>]*stroke-width="([\d.]+)"/g)].map(m => +m[1]), polys = svg => [...svg.matchAll(/<polygon points="([^"]*)" fill="[^"]*" stroke="none"/g)].map(m => m[1].trim().split(' ').length);

test('DXF: a layer can have thinner lines in the preview; not in the file, not with a pen', () => {
  const d0 = draw(), d1 = draw(0.35), w0 = widths(S.toSVG(d0)), w1 = widths(S.toSVG(d1)); assert.equal(w0.length, 3); assert.ok(w0.every(v => v === w0[0]), w0); assert.equal(w1[0], w0[0]); [1, 2].forEach(i => assert.ok(Math.abs(w1[i] / w0[i] - 0.35) < 0.02, `${w1}`));
  assert.equal(d1.toDXF(), d0.toDXF()); assert.equal(S.toSVG(d1, { pen: {} }), S.toSVG(d0, { pen: {} })); assert.equal(S.toSVG(draw(1)), S.toSVG(d0)); assert.ok(!('w' in d0.L['T-B']));
});

test('DXF: several opaque SOLIDs as one shape in the preview; the file has every SOLID', () => {
  const d0 = draw(), d1 = draw(undefined, { poly: [[0, 1], [5, 1], [10, 1], [10, 2], [5, 2], [0, 2]] }, { noPreview: true }); assert.equal(d1.toDXF(), d0.toDXF()); assert.ok(S.validate(d1.toDXF()).ok); assert.deepEqual(polys(S.toSVG(d0)), [4, 4]); assert.deepEqual(polys(S.toSVG(d1)), [6]);
});
