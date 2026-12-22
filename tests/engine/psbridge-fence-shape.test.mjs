// apps/ps-bridge FENCE-PS (2026-12-22, display only): a railing or fence drawn as a post on a base plate with three rails and, for a sidewalk
// railing or fence, a mesh (shared/barrier.js fenceParts, one copy with the Steel Bridge app; was a filled 3 in post): the figure
// (ui/xsfig.js) and the typical-section sheet (ui/sheets.js) draw the same parts.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}: ${a} vs ${b}`);
const project = () => { const P = W.PSBModel.newProject(); Object.assign(P.spans, { lengths: [100] }); Object.assign(P.xs, { bays: [8, 8, 8], nb: 4, skews: [0, 0], ohL: 3, ohR: 3 }); W.PSBBridge.fill(P); P.design = { g: 2, s: 1 };
  P.xs.dl = W.PSBBridgeDL.defaults(P); P.xs.dl.swR = { w: 6, t: 8, fence: 0.05, fenceX: 3 }; P.xs.dl.barL = { ...P.xs.dl.barL, type: 'curb', cw: 12, ch: 10, rw: 0.05, rp: 0.5 }; return P; };

test('fenceParts: plate 6 x 3/4, post 2 in to 42 in, three rails 2 in on the deck side; the mesh for a fence only; all within 3 in', () => {
  const F = W.SharedBarrier.fenceParts, r = F({ k: 'rail', sd: 'L', h: 42 }), f = F({ k: 'fence', sd: 'R', h: 42 });
  assert.equal(r.length, 5); assert.equal(f.length, 7);
  assert.deepEqual(JSON.parse(JSON.stringify(r[0].r)), [-3, 0, 3, 0.75]); assert.deepEqual(JSON.parse(JSON.stringify(r[1].r)), [-1, 0.75, 1, 42]);
  assert.deepEqual(JSON.parse(JSON.stringify(r[2].r)), [1, 40, 2.4, 42]); assert.deepEqual(JSON.parse(JSON.stringify(f[2].r)), [-2.4, 40, -1, 42]);   // the right side: the deck to the left
  [...r, ...f].forEach(q => (q.r ? [[q.r[0], q.r[1]], [q.r[2], q.r[3]]] : q.p).forEach(([u, y]) => assert.ok(Math.abs(u) <= 3 + 1e-9 && y >= 0 && y <= 42 + 1e-9)));
});
test('the figure\'s parts at the entered positions, on the base below; the caption says shape and height schematic', () => {
  const m = W.PSBXsFig.model(project(), 1), fence = m.app.find(a => a.kind === 'fence'), rail = m.app.find(a => a.kind === 'rail');
  near(fence.xl, m.Wd - 36, 'fence 3 ft from the right edge'); near(rail.xl, 6, 'railing 0.5 ft from the left edge'); near(fence.x1 - fence.x0, 6, 'width');
  const p = W.PSBXsFig.railParts(fence); near(p[1].r[0], m.Wd - 37, 'post'); near(p[1].r[1], fence.y0 + 0.75, 'post on the plate'); near(p[1].r[3], fence.y0 + 42, 'top'); assert.ok(p.some(q => q.p));
  assert.ok(!W.PSBXsFig.railParts(rail).some(q => q.p), 'a curb railing has no mesh');
  assert.ok(/shape and height of the railings and fences \(42 in\)/.test(W.PSBXsFig.legend(m)));
  const s = W.PSBXsFig.svg(project(), 1, 900, {}).svg; assert.equal((s.match(/xs-mesh/g) || []).length, 2); assert.equal((s.match(/xs-post/g) || []).length, 10); assert.ok(!/NaN|undefined/.test(s));
});
