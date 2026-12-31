// Projects that the Sheet Pile Wall and Soldier Pile Wall tests share (shoring-app.test.mjs, shoring-size.test.mjs): the loaded files and a set of
// variants of the starting project. Not a test file.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadShared, ROOT } from './harness.mjs';
export const W = loadShared('steps.js', 'report.js', 'aisc-w.js', 'aisc-hp-c.js', 'aisc-hss.js', 'dxf.js', 'sheet-piles.js', 'shoring-soil.js', 'shoring-wall.js', 'shoring-springs.js', 'shoring-support.js', 'shoring-connect.js', 'shoring-model.js', 'shoring-design.js', 'shoring-draw.js', 'shoring-notes.js', 'shoring-report.js', 'shoring-size.js');
export const D = W.SharedShoringDesign, R = W.SharedShoringReport, near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`), J = v => JSON.parse(JSON.stringify(v));
export const katex = createRequire(import.meta.url)(path.join(ROOT, 'tests/libs/katex@0.16.9/dist/katex.min.js')), KINDS = ['sheet', 'soldier'], of = k => W.SharedShoringModel.of(k);
export const V = {
  start: () => {}, cantilever: P => { P.sup = []; P.geom.H = 10; P.De = 14; },
  clay: (P, M) => { P.soil.layers = [M.layer({ name: 'Clay', kind: 'clay', su: 700, g: 115, gs: 115, t: 30 }), M.layer({ name: 'Clay 2', kind: 'clay', su: 1500, g: 120, gs: 120 })]; P.stab.B = 40; P.stab.Lx = 80; P.soil.clayMin = true; P.sup.push(M.support('tieback', { z: 13, ang: 20, sx: 8 })); },
  permanent: P => { P.use = 'perm'; P.eq.on = true; P.eq.kv = 0.05; P.lag.type = 'cip'; P.geom.beta = 10; P.vert.PD = 5; P.vert.PL = 3; P.vert.e = 6; P.vert.fs = 1; P.vert.qp = 20; P.stab.gs = 1.6; P.crit.defl = 1; },
  levels: (P, M) => { P.geom.H = 30; P.De = 20; P.sup = [6, 15, 23].map((z, i) => M.support(['tieback', 'deadman', 'raker'][i], { z, ang: 20, sx: 8 })); P.water = { on: true, zr: 15, zf: null, flow: 'seep' }; P.sur.qD = 100; P.sur.local = [M.local(), Object.assign(M.local(), { type: 'line', Q: 2, x: 6 }), Object.assign(M.local(), { type: 'point', P: 20, x: 8, y: 2 }), M.local({ type: 'rail', S: 22, H1: 1 })]; },
  asd: P => { P.basis = 'asd'; P.lag.type = 'precast'; P.soil.ka = 'coulomb'; P.soil.kp = 'wall'; P.soil.layers.forEach(l => { l.da = 12; l.dp = 12; }); },
  asdeq: P => { P.basis = 'asd'; P.use = 'perm'; P.eq.on = true; P.lag.type = 'plate'; P.sup[0].tendon = { type: 'bar', n: 1, A: 1.58, fu: 150 }; }, strut: (P, M) => { P.sup[0] = M.support('strut', { z: 5, sx: 12 }); P.lag.type = 'plate'; P.lag.S = 3; P.method.one = 'app'; },
  out: (P, M) => { P.geom.H = 22; P.sup = [6, 14].map(z => M.support('strut', { z, sx: 8 })); P.rem = [M.step({ z: 21.5 }), M.step({ name: 'Floor slab', z: 12 })]; }, out1: (P, M) => { P.basis = 'asd'; P.rem = [M.step({ z: 17.5 })]; }, out0: (P, M) => { P.geom.H = 12; P.De = 20; P.rem = [M.step({ z: null })]; }
};
export const make = (k, v) => { const M = of(k), P = M.defaults(); V[v](P, M); return P; };
