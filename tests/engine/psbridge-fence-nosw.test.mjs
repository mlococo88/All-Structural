// FNC0 (2026-12-03, engineer: "Getting this error but I dont have a sidewalk", both deck edges "Curb and railing", sidewalk width 0):
// apps/ps-bridge engine/bridge-dl.js. The sidewalk railing / fence inputs are shown only with a sidewalk (ui/bridgedl.js), but a value
// entered while there was one stayed in the project after the width was set to 0 and was still checked: "Left sidewalk railing or fence:
// its position from the deck edge must be on the sidewalk (... no sidewalk is entered)", an input error the engineer could not see or
// clear. Now a railing / fence is read only where its sidewalk is entered (width > 0): with no sidewalk no error, no load, not drawn;
// the stored values are kept (CLAUDE.md §5). With a sidewalk: as before.
// Check: the same bridge with the stored fence values and with them removed: the same DC2 per line (no fence load either way).
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
const APP = path.join(ROOT, 'apps/ps-bridge');
const PBD = ['model', 'library', 'section', 'strands', 'losses-ll', 'handling-deck', 'lldf-flexure', 'external', 'compute', 'optimize', 'merge'].map(n => path.join(APP, `engine/pbd-${n}.js`));
const W = loadShared('steps.js', 'barrier.js', ...PBD, ...['sections', 'model', 'rigid', 'lldf-fg', 'reltension', 'holddown', 'pierblock', 'design', 'bridge', 'bridge-dl'].map(n => path.join(APP, `engine/${n}.js`)));
W.PSBSections.install();
const J = v => JSON.parse(JSON.stringify(v)), DL = W.PSBBridgeDL;
function project(f) {
  const P = W.PSBModel.defaultProject(); Object.assign(P.spans, { lengths: [100], continuity: 'simple' });
  Object.assign(P.xs, { bays: [8, 8, 8], nb: 4, skews: [0, 0], ohL: 3, ohR: 3 }); P.types = W.PSBBridge.newTypes(P); P.design = { g: 2, s: 1 };
  P.xs.dl = DL.defaults(P);
  ['L', 'R'].forEach(s => { P.xs.dl['bar' + s] = { ...P.xs.dl['bar' + s], type: 'curb', cw: 24, ch: 9, rw: 0.1, rp: 1, rf: 2, face: 0 }; });
  if (f) f(P); return P;
}
const fenceErr = P => DL.checks(P).filter(e => /railing or fence/.test(e.msg));
const dc2 = P => [1, 2, 3, 4].map(g => DL.line(P, g).DC2);

test('FNC0: no sidewalk, a railing / fence stored from before: no input error, no load; the values kept', () => {
  const P = project(Q => { Q.xs.dl.swL = { w: 0, t: 8, fence: 0.05, fenceX: 3 }; Q.xs.dl.swR = { w: 0, fence: 0.05, fenceX: 3 }; });
  assert.deepEqual(J(fenceErr(P)), [], 'no fence error with no sidewalk');
  assert.deepEqual(J(DL.checks(P)), [], 'no input error at all');
  const C = project(Q => { Q.xs.dl.swL = { w: 0 }; Q.xs.dl.swR = { w: 0 }; });
  assert.deepEqual(J(dc2(P)), J(dc2(C)), 'the same DC2 per line as with no fence stored');
  assert.equal(P.xs.dl.swL.fenceX, 3, 'stored value kept'); assert.equal(P.xs.dl.swR.fence, 0.05);
});

test('FNC0: with a sidewalk the railing / fence is checked and loaded as before', () => {
  const P = project(Q => { Q.xs.dl.swL = { w: 6, t: 8, fence: 0.05, fenceX: 7 }; });
  assert.ok(fenceErr(P).some(e => /0 < x ≤ 6 ft/.test(e.msg)), 'a fence beyond the sidewalk: the error as before');
  const A = project(Q => { Q.xs.dl.swL = { w: 6, t: 8, fence: 0.05, fenceX: 3 }; }), B = project(Q => { Q.xs.dl.swL = { w: 6, t: 8 }; });
  assert.deepEqual(J(fenceErr(A)), []);
  const a = dc2(A), b = dc2(B), sum = v => v.reduce((x, y) => x + y, 0);
  assert.ok(Math.abs(sum(a) - sum(b) - 0.05) < 1e-9, `the fence's 0.05 klf distributed (${sum(a)} vs ${sum(b)})`);
});
