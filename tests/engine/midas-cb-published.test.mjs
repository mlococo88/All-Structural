// apps/midas-continuous-beam/index.html: the tool's independent check solver (direct stiffness) and HL-93 envelope checked against
// published values (overnight pending-log run 2026-12-08, MCBVER; pending/midas-continuous-beam.md "Verification against published
// worked examples"). The page's own code from `function depthAt(` up to `function showSectInfo(` (model, solver, HL-93 envelope) runs
// in a Node vm; `spans` is set here as the page's span inputs would set it. Sources cited, numbers paraphrased and re-derived by hand.
// The source pages could not be opened from the session's network: numbers from search summaries, each re-derived below.
//
// 1. AISC Steel Construction Manual (15th Ed.) Table 3-23, three equal continuous spans, uniform load on all spans (also The
//    Engineering ToolBox, "Continuous Beams - Moment and Reaction Support Forces"):
//    https://www.engineeringtoolbox.com/continuous-beam-moment-reaction-support-forces-distributed-point-loads-d_1988.html
//    R_end = 0.4 wL, R_int = 1.1 wL, M_support = -0.10 wL^2, M+ end span 0.08 wL^2 (at 0.4L), centre span 0.025 wL^2.
//    Also two equal spans: R_end = 3/8 wL, R_int = 10/8 wL, M_support = -wL^2/8.
// 2. Caltrans Bridge Design Memo 4.7 (Oct. 2023), Table 4.7.2, HL-93 one lane, simple span (as pinned for the Moving Load Generator
//    in tests/engine/mlg-published.test.mjs):
//    https://dot.ca.gov/-/media/dot-media/programs/engineering/documents/bridgedesignmemos/04/202310-bdm0407maximummomentsandshearsforhl-93andp15loads-a11y.pdf
//    30 ft: M = 397.0 kip-ft (504.3 with IM), V = 59.2 kips (75.6 with IM); 100 ft: M = 2320.0 (2821.6), V = 97.3 (118.8).
//    By hand (AASHTO LRFD 9th Ed. 3.6.1.2, IM 33 % on truck/tandem only, 3.6.2.1): 30 ft M: tandem 25(7.5) + 25(5.5) = 325 + lane
//    0.64(30)^2/8 = 72; V: truck 32 + 32(16/30) + 8(2/30) = 49.6 + lane 9.6. 100 ft M: truck 32(25) + 32(18) + 8(18) = 1520 + lane 800;
//    V: truck 32 + 32(0.86) + 8(0.72) = 65.28 + lane 32.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const html = fs.readFileSync(path.join(ROOT, 'apps/midas-continuous-beam/index.html'), 'utf8');
const a = html.indexOf('function depthAt('), b = html.indexOf('function showSectInfo(');
assert.ok(a > 0 && b > a, 'engine markers');
const ctx = { Math, Array, Float64Array, Map, Set, Object, Number, Error, isFinite }; vm.createContext(ctx);
vm.runInContext(html.slice(a, b).replace(/^const /gm, 'var '), ctx, { filename: 'midas-continuous-beam (engine)' });
const near = (x, y, tol, msg) => assert.ok(Math.abs(x - y) <= tol, `${msg}: ${x} vs ${y} (tol ${tol})`);
// prismatic girder plates (in); n elements per span
const spansOf = (Ls, n) => Ls.map(L => ({ L, n, DL: 48, DM: 48, DR: 48, tw: 0.5, bt: 16, tt: 1, bb: 18, tb: 1.5 }));
function setup(Ls, n) { ctx.spans = spansOf(Ls, n); const m = ctx.buildModel(); return { m, solve: ctx.makeSolver(m), pts: ctx.outPoints(m) }; }
const at = (pts, x) => pts.findIndex(p => Math.abs(p.x - x) < 1e-9);

test('three equal spans, uniform load (AISC Manual Table 3-23): reactions 0.4/1.1 wL, M_B -0.10 wL^2, M+ 0.08 and 0.025 wL^2', () => {
  const L = 50, w = 1, { m, solve, pts } = setup([L, L, L], 20), st = ctx.solveState(m, solve, () => -w, null);
  const R = m.supports.map(n => st.react.get(n));
  near(R[0], 0.4 * w * L, 1e-9, 'R_A = 0.4wL = 20'); near(R[1], 1.1 * w * L, 1e-9, 'R_B = 1.1wL = 55');
  near(R[2], 1.1 * w * L, 1e-9, 'R_C'); near(R[3], 0.4 * w * L, 1e-9, 'R_D');
  near(st.M[at(pts, L)], -0.10 * w * L * L, 1e-9, 'M_B = -0.10wL^2 = -250');
  near(st.M[at(pts, 0.4 * L)], 0.08 * w * L * L, 1e-9, 'M+ end span at 0.4L = 0.08wL^2 = 200');
  near(st.M[at(pts, 1.5 * L)], 0.025 * w * L * L, 1e-9, 'M+ centre span = 0.025wL^2 = 62.5');
  near(st.V[at(pts, 0)], 0.4 * w * L, 1e-9, 'V at A');
});

test('two equal spans, uniform load (Table 3-23): 3/8, 10/8 wL; M_B = -wL^2/8 (the fix log MCB1 check case)', () => {
  const L = 50, { m, solve, pts } = setup([L, L], 10), st = ctx.solveState(m, solve, () => -1, null);
  near(st.react.get(m.supports[0]), 18.75, 1e-9, 'R_A'); near(st.react.get(m.supports[1]), 62.5, 1e-9, 'R_B');
  near(st.M[at(pts, L)], -312.5, 1e-9, 'M_B');
});

// simple span: lane DF = 1, MPF = 1 (opts as loadVals() returns them)
const opts = im => ({ dfM: 1, dfV: 1, im, mpf: 1, dual: false });
function hl93(L, n, im) { const { m, solve, pts } = setup([L], n); const E = ctx.hl93Envelope(m, solve, opts(im)); return { E, pts, m }; }

for (const [L, M0, Mi, V0, Vi] of [[30, 397.0, 504.3, 59.2, 75.6], [100, 2320.0, 2821.6, 97.3, 118.8]]) {
  test(`HL-93 simple span ${L} ft (Caltrans BDM 4.7 Table 4.7.2): midspan M and end V, without and with IM`, () => {
    const n = L === 30 ? 6 : 10;
    for (const [im, Mref, Vref] of [[0, M0, V0], [0.33, Mi, Vi]]) {
      const { E, pts, m } = hl93(L, n, im);
      const M = E.pts[at(pts, L / 2)].Mmax, V = E.pts[at(pts, 0)].Vmax, R = E.react.get(m.supports[0]).max;
      near(M, Mref, 0.06, `midspan M, IM ${im}`);
      near(V, Vref, 0.06, `end V, IM ${im}`);
      near(R, V, 1e-9, 'end reaction = end shear');
    }
  });
}
