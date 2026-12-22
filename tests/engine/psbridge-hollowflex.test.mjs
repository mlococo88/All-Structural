// apps/ps-bridge HOLF (2026-12-22, CLAUDE.md §4; fixlog/ps-bridge.md HOLF): the positive-moment flexural resistance of a section with voids
// where the stress block reaches below the top of a void (engine/hollowflex.js): the void taken out of the compression area. Before, the
// block kept the full beam width below the top slab (the moved engine's flange rule, b_w = b_tf): c too small, φ and M_n too high.
//   1. hand check: MassDOT B48-36 adjacent box, no topping, 42 strands: Eq. 5.6.3.1.1-3 with the webs' width below the top slab;
//   2. the void area and its first moment against a numerical integration: a rectangular cell, round voids, a topping above;
//   3. round voids and a composite box: equilibrium and M_n from a numerical integration of the net block;
//   4. strain compatibility: the same block, C = T;
//   5. a strand not fully developed: the developed tension balanced by the net block;
//   6. nothing changes where the block stays above the voids or there is no void: the engine's result object itself, every library shape;
//   7. the worked steps = the engine values; the note.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1]));
const W = loadShared(...files), H = W.PSBHollowFlex, G = vm.runInContext('GIRDERS', W), D0 = vm.runInContext('DEFAULTS', W);
const W0 = loadShared(...files.filter(f => !/hollowflex\.js$/.test(f)));   // the engine without the module
const J = v => JSON.parse(JSON.stringify(v));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const row = (n, y, nd, dbnd) => ({ n, y, nd: nd || 0, dbnd: dbnd || 0 });
/* one girder of the engine: name, topping ts (in), straight rows, span L (ft), f'c 8 ksi */
function mk(name, ts, rows, L, o) {
  const inp = Object.assign(J(D0), { girder: name, ts, th: ts ? 1 : 0, L, S: (G[name].w || 48) / 12, rows }); inp.harp.n = 0; inp.mat.fc = 8; Object.assign(inp.opt, o || {});
  const g = W.girderGross(inp), cp = W.compositeProps(inp, g), ss = W.strandSys(inp, g); return { inp, g, cp, ss };
}
/* the net block by strips: { A, S } to the depth a */
function strips(q, m, a, n = 40000) {
  const { inp, g, cp } = q, hf = m.hf, vs = W.sectionVoids(g); let A = 0, S = 0;
  for (let i = 0; i < n; i++) { const z = (i + 0.5) * a / n, y = cp.hc - z; let w = z <= hf ? m.b : m.bw;
    vs.forEach(v => { if (v.type === 'rect') { if (Math.abs(y - v.y) < v.h / 2) w -= v.w; } else { const d = Math.abs(y - v.y); if (d < v.d / 2) w -= 2 * Math.sqrt(v.d * v.d / 4 - d * d); } });
    A += w * a / n; S += w * z * a / n; }
  return { A, S };
}
const model = q => { const t = +q.inp.ts > 0; return { fcd: t ? +q.inp.mat.fcd : +q.inp.mat.fc, hf: t ? +q.inp.ts + +q.inp.th : q.g.d[0], b: q.cp.beff, bw: q.g.btf }; };

test('HOLF 1: MassDOT B48-36 adj., no topping, 42 strands of 0.6 in, f′c 8 ksi: c, φ, M_n by hand (webs only below the 5½ in top slab)', () => {
  const q = mk('MassDOT B48-36 adj.', 0, [row(22, 2.25), row(20, 4.25)], 85), f = W.flexure(q.inp, q.g, q.cp, q.ss, 42.5, 165);
  const e = G['MassDOT B48-36 adj.'], b = e.w, wv = e.voidW, zv = 36 - e.wall - e.voidH; near(zv, 5.5, 1e-12); assert.equal(b, 47.5); near(b - wv, 10, 1e-9);   // two webs of 5 in, net of the shear keys
  // by hand: A_ps = 42 × 0.217 = 9.114 in²; y_ps = (22 × 2.25 + 20 × 4.25)/42 = 3.202 in; d_p = 32.798 in; β_1 = 0.65
  const Aps = 42 * 0.217, dp = 36 - (22 * 2.25 + 20 * 4.25) / 42, k = 0.28, b1 = 0.65;
  const c = (Aps * 270 - 0.85 * 8 * wv * zv) / (0.85 * 8 * b1 * (b - wv) + k * Aps * 270 / dp), a = b1 * c, fps = 270 * (1 - k * c / dp);
  const Ac = b * a - wv * (a - zv), Sc = b * a * a / 2 - wv * (a * a - zv * zv) / 2, Mn = Aps * fps * dp - 0.85 * 8 * Sc;
  near(c, 16.229, 0.001); near(Aps * fps, 0.85 * 8 * Ac, 1e-6, 'equilibrium');
  const dt = 36 - 2.25, et = 0.003 * (dt / c - 1), phi = Math.min(1, Math.max(0.75, 0.75 + 0.25 * (et - 0.002) / 0.003));
  near(f.c, c, 1e-8); near(f.a, a, 1e-8); near(f.fps, fps, 1e-6); near(f.Mn, Mn, 1e-4); near(f.et, et, 1e-10); near(f.phi, phi, 1e-8); near(f.phiMn, phi * Mn, 1e-3);
  // before: the void counted as concrete
  const f0 = W0.flexure(q.inp, q.g, q.cp, q.ss, 42.5, 165), c0 = Aps * 270 / (0.85 * 8 * b1 * b + k * Aps * 270 / dp);
  near(f0.c, c0, 1e-9); near(f.hol.c0, f0.c, 0); near(f.hol.phiMn0, f0.phiMn, 0); near(c0, 10.65, 0.02); assert.equal(f0.phi, 1);
  assert.ok(f.phiMn / f0.phiMn < 0.85, `φM_n ${(f0.phiMn / 12).toFixed(0)} → ${(f.phiMn / 12).toFixed(0)} kip-ft`);
});

test('HOLF 2: the void area and first moment = a numerical integration (rectangular cell, round voids, with and without a topping)', () => {
  for (const [name, ts] of [['MassDOT B48-36 adj.', 0], ['MassDOT B36-42 spread', 6], ['MassDOT S48-21', 0], ['AASHTO SIV-48 (21in)', 6]]) {
    const q = mk(name, ts, [row(20, 2.25)], 60), z = H.zv(q.g, q.cp), vs = W.sectionVoids(q.g); assert.ok(z > 0 && vs.length, name);
    for (const t of [0.5, 3, 8, 11, 40]) { const a = Math.min(z + t, q.cp.hc), v = H.voidOf(q.g, q.cp, a), full = { hf: 0, b: 0, bw: 0 }, s = strips(q, full, a);
      near(v.A, -s.A, 1e-3 * Math.max(1, v.A), `${name} A_v at ${a}`); near(v.S, -s.S, 1e-3 * Math.max(1, v.S), `${name} S_v at ${a}`); }
    assert.deepEqual({ ...H.voidOf(q.g, q.cp, z - 0.01) }, { A: 0, S: 0 }); }
});

test('HOLF 3: round voids, and a composite box with the block through the deck and the top slab: equilibrium and M_n on the net block', () => {
  for (const [name, ts, rows, L] of [['MassDOT S48-21', 0, [row(22, 2.25), row(12, 4.25)], 50], ['MassDOT B36-42 adj.', 6, [row(16, 2.25), row(16, 4.25), row(8, 6.25)], 95], ['MassDOT B48-30 spread', 0, [row(22, 2.25), row(18, 4.25)], 75]]) {
    const q = mk(name, ts, rows, L), f = W.flexure(q.inp, q.g, q.cp, q.ss, L / 2, 165), m = model(q); assert.ok(f.hol, `${name}: a = ${f.a} into the void`); assert.ok(!f.devGov);
    const s = strips(q, m, f.a), Aps = q.ss.at(L / 2).Aps; near(0.85 * m.fcd * s.A, Aps * f.fps, 2e-3 * Aps * f.fps, name + ': C = T');
    near(f.Mn, Aps * f.fps * f.dp - 0.85 * m.fcd * s.S, 1e-3 * f.Mn, name + ': M_n'); near(f.fps, 270 * (1 - 0.28 * f.c / f.dp), 1e-6); assert.ok(f.c > f.hol.c0 && f.phiMn < f.hol.phiMn0); }
});

test('HOLF 4: strain compatibility: the void out of C and its moment, C = T', () => {
  const q = mk('MassDOT B48-36 adj.', 0, [row(22, 2.25), row(20, 4.25)], 85), f = W.PSBStrComp.flexure(q.inp, q.g, q.cp, q.ss, 42.5, 165), f0 = W0.PSBStrComp.flexure(q.inp, q.g, q.cp, q.ss, 42.5, 165);
  const s = strips(q, model(q), f.a), T = f.sc.layers.reduce((t, l) => t + l.A * l.f, 0); near(0.85 * 8 * s.A, T, 2e-3 * T); near(f.sc.C, T, 1e-5); near(f.Mn, f.sc.Td - 0.85 * 8 * s.S, 1e-3 * f.Mn);
  assert.ok(f.hol && f.c > f0.c && f.phiMn < f0.phiMn);
});

test('HOLF 5: strand not fully developed (5.9.4.3.2): the developed tension balanced by the net block', () => {
  const q = mk('MassDOT B48-36 adj.', 0, [row(22, 2.25), row(20, 4.25)], 85); let n = 0;
  for (const x of [3, 5, 7, 9, 11, 13]) { const f = W.flexure(q.inp, q.g, q.cp, q.ss, x, 165); if (!f.hol || !f.devGov) continue; n++;
    const m = model(q), s = strips(q, m, f.a), T = q.ss.devForce(x, f.fpsFull, 165).T; near(0.85 * 8 * s.A, T, 2e-3 * T, 'x ' + x); near(f.Mn, T * f.dp - 0.85 * 8 * s.S, 1e-3 * f.Mn); }
  assert.ok(n >= 1, 'a developed-tension station in the void');
});

test('HOLF 6: no void, or a block above it: the engine\'s own result, every library shape; a new project unchanged', () => {
  let same = 0, hit = 0;
  for (const name of Object.keys(G)) { if (name === 'Custom') continue;
    for (const ts of [0, 8]) for (const N of [8, 24, 40]) { let q; try { q = mk(name, ts, [row(Math.min(N, 20), 2.5)].concat(N > 20 ? [row(N - 20, 4.5)] : []), Math.max(20, 2 * (+G[name].h || 40))); } catch (e) { continue; }
      const x = q.inp.L / 2; let f0; try { f0 = W0.flexure(q.inp, q.g, q.cp, q.ss, x, 165); } catch (e) { continue; }
      const f = W.flexure(q.inp, q.g, q.cp, q.ss, x, 165), z = H.zv(q.g, q.cp);
      if (z == null || f0.a <= z) { assert.ok(!f.hol || z != null, name); if (!f.hol) { assert.deepEqual(J(f), J(f0), `${name} t_s ${ts} N ${N}`); same++; } else hit++; } else { assert.ok(f.hol, name); hit++; } } }
  assert.ok(same > 200 && hit > 20, `${same} unchanged, ${hit} into a void`);
  const P = W.PSBModel.newProject(), c = W.PSBBridge.cells(P)[1], i = W.PSBDesign.cellInputs(P, c.k, c.g), A = W.PSBHoldDown.compute(J(i)), B = W0.PSBHoldDown.compute(J(i)); assert.deepEqual(J(A), J(B));
});

test('HOLF 7: the worked steps = the engine values, both methods; the Flexure tab note', () => {
  for (const [name, L, rows, sc] of [['MassDOT B48-36 adj.', 85, [row(22, 2.25), row(20, 4.25)], false], ['MassDOT B48-36 adj.', 85, [row(22, 2.25), row(20, 4.25)], true], ['MassDOT S48-21', 50, [row(22, 2.25), row(12, 4.25)], false], ['MassDOT B48-36 adj.', 85, [row(16, 2.25)], false]]) {
    const P = W.PSBModel.newProject(); P.base.girder = name; P.base.harp.n = 0; P.base.ts = 0; P.types.forEach(T => { T.ovr = {}; }); P.base.rows = rows; P.base.mat.fc = 8; P.base.mat.fci = 6; P.spans.lengths = [L];
    P.xs.bays = Array(P.xs.nb - 1).fill(4); if (sc) P.base.opt.flexStrain = true;
    const c = W.PSBBridge.cells(P)[1], i = W.PSBDesign.cellInputs(P, c.k, c.g), R = W.PSBHoldDown.compute(J(i)), S = W.PSBWorkedStrength.flexure(i, R), ids = S.steps.map(s => s.id), hol = !!R.fMid.hol;
    assert.equal(hol, rows.length === 2, name); assert.equal(ids.includes('fx.Sc'), hol); assert.equal(new Set(ids).size, ids.length, 'each id once');
    ['fx.dp', 'fx.c', 'fx.a', 'fx.fps', 'fx.Mn', 'fx.phi', 'fx.phiMn'].forEach(id => assert.ok(ids.includes(id), id));
    S.pairs.forEach(p => near(p.shown, p.engine, 1e-7 * Math.max(1, Math.abs(p.engine)), `${name} ${p.id}`));
    const note = H.note(R); assert.match(note, hol ? /into the void/ : /above the void, nothing taken out/); assert.match(note, /5\.6\.3\.2\.2/); }
  const P = W.PSBModel.newProject(), c = W.PSBBridge.cells(P)[1]; assert.equal(H.note(W.PSBHoldDown.compute(W.PSBDesign.cellInputs(P, c.k, c.g))), '');
});
