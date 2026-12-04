// apps/ps-bridge PHIW (2026-12-04, engineer: "Yes build it, and add the phi_w check too"; fixlog/ps-bridge.md PHIW; CLAUDE.md §4):
// the reduction factor φ_w on the 0.60 f′c Service I compression limit of a hollow section (AASHTO LRFD 10th Ed. Table 5.9.2.3.2a-1,
// Art. 5.9.2.3.2a, 5.6.4.7.1, 5.6.4.7.2; engine/phiw.js). Hand checks (made-up bridges):
//   1. a made-up thin-walled box (Custom, 48 × 48 in, webs 2 in, slabs 3 in, void 44 × 42 in), two 60 ft spans made continuous, f′c 8.5 ksi:
//      λ_w webs 42 / 2 = 21, slabs 44 / 3 = 14.67; φ_w = 1 − 0.025 (21 − 15) = 0.85; 0.60 (0.85)(8.5) = 4.335 ksi (was 5.10); the check
//      "Srv comp (full)" r = f / 4.335; the bottom near the interior support found again with the new limit.
//   2. φ_w(λ_w) of 5.6.4.7.2 at the breaks; λ_w > 35: 0.75 and a warning of the design.
//   3. every standard box beam of the library: λ_w ≤ 15 (φ_w = 1.0); every tab design: checks and warnings as without the module.
//   4. open and solid sections: φ_w = 1.0 with the reason (I-girder, NEXT, solid slab, voided slab).
//   5. the worked steps (st.lim.*) = the engine values; the 0.45 f′c limit has no φ_w.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel, PW = W.PSBPhiW;
const J = v => JSON.parse(JSON.stringify(v));
const GIRDERS = vm.runInContext('GIRDERS', W);   // the engine's library table (a const of the moved engine, not on window)
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''}: ${a} vs ${b}`);
const norm = P => M.importJSON(M.exportJSON(P)).project;
const cell = (P, g) => { const c = W.PSBBridge.cells(P).find(z => z.g === g) || W.PSBBridge.cells(P)[0]; const i = W.PSBDesign.cellInputs(P, c.k, c.g); return { i, R: W.PSBHoldDown.compute(J(i)) }; };
const thinBox = f => { const P = M.newProject(); P.base.girder = 'Custom';
  P.base.cust = { box: true, h: 48, w: 48, A: 456, I: 170712, yb: 24, bw: 4, wall: 3, voidW: 44, voidH: 42 };   // A = 48² − 44 × 42; I = (48 × 48³ − 44 × 42³) / 12 (void centred)
  P.base.ts = 6; P.base.harp.n = 0; P.base.rows = [{ n: 10, y: 2 }]; P.spans = { lengths: [60, 60], continuity: 'composite' }; Object.assign(P.base.cont, { on: true, restraint: false });
  if (f) f(P); P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); return norm(P); };
const ck = (R, n) => R.checks.find(c => c.n === n);

test('PHIW 1: thin-walled box: λ_w = 21 (webs), φ_w = 0.85, 0.60 φ_w f′c = 4.335 ksi; the checks against it', () => {
  const { i, R } = cell(thinBox(), 2), p = R.phiw;
  assert.equal(+i.mat.fc, 8.5); assert.equal(p.applies, true);
  assert.deepEqual(J(p.walls.map(q => [q.k, q.Xu, q.t])), [['web', 42, 2], ['top', 44, 3], ['bot', 44, 3]]);
  near(p.lam, 21, 1e-12, 'λ_w = 42 / 2'); assert.equal(p.gov, 'web'); near(p.walls[1].lam, 44 / 3, 1e-12);
  near(p.phi, 0.85, 1e-12, 'φ_w = 1 − 0.025 (21 − 15)');
  near(p.srvC2_0, 5.10, 1e-12, 'before: 0.60 × 8.5'); near(R.lim.srvC2, 4.335, 1e-12, 'after: 0.60 × 0.85 × 8.5');
  near(R.lim.srvC1, 0.45 * 8.5, 1e-12, '0.45 f′c: no φ_w');
  const c = ck(R, 'Srv comp (full)'); assert.equal(c.lim, R.lim.srvC2); near(c.r, c.v / 4.335, 1e-12); assert.equal(c.pass, c.r <= 1.0001);
  // the interior support: the station and the governing case found again over the half span next to it (span 1 of 2: x ≥ L/2)
  assert.equal(R.cont.unit.s, 1); assert.equal(R.cont.unit.spans.length, 2);
  const v = R.cont.svc, gp = R.grid.filter(r => r.x >= R.L / 2 - 1e-9 && typeof r.s1BotN === 'number');
  const rB = r => Math.max(r.s1BotN / (0.45 * 8.5), r.s2BotN / 4.335), w = gp.reduce((b, r) => (rB(r) > rB(b) ? r : b), gp[0]);
  assert.equal(v.wB.x, w.x); near(v.rBot, rB(w), 1e-12);
  const cb = ck(R, 'Srv comp (bot, −M, 5.12.3.3.5)'); assert.ok(cb); near(cb.r, v.rBot, 1e-12); assert.equal(cb.lim, v.limBot); assert.equal(cb.loc, w.x);
  // without the module: the engine's 0.60 f′c, every other value the same
  const save = W.PSBPhiW; W.PSBPhiW = undefined; const R0 = W.PSBHoldDown.compute(J(i)); W.PSBPhiW = save;
  near(R0.lim.srvC2, 5.10, 1e-12); near(ck(R0, 'Srv comp (full)').r, c.v / 5.10, 1e-12);
  assert.deepEqual(J(R0.checks.filter(q => !/^Srv comp \((full|bot)/.test(q.n))), J(R.checks.filter(q => !/^Srv comp \((full|bot)/.test(q.n))));
});

test('PHIW 2: φ_w of 5.6.4.7.2 at the breaks; λ_w > 35: 0.75 and a warning', () => {
  [[10, 1], [15, 1], [20, 0.875], [25, 0.75], [30, 0.75], [35, 0.75], [40, 0.75]].forEach(([l, f]) => near(PW.phiOf(l), f, 1e-12, 'λ_w ' + l));
  const { R } = cell(thinBox(P => { Object.assign(P.base.cust, { w: 48, voidW: 46, bw: 2, A: 2304 - 46 * 42, I: (48 * 48 ** 3 - 46 * 42 ** 3) / 12 }); }), 2);
  near(R.phiw.lam, 42, 1e-12, 'webs 42 / 1'); assert.equal(R.phiw.phi, 0.75); assert.ok(R.warns.some(t => /λ_w = X_u \/ t = 42\.0 > 35/.test(t)), 'warning');
});

test('PHIW 3: every standard box of the library: λ_w ≤ 15 (φ_w = 1.0); every tab design: as without the module', () => {
  const G = GIRDERS, boxes = Object.keys(G).filter(k => G[k] && G[k].box);
  assert.ok(boxes.length >= 8, boxes.join(', '));
  boxes.forEach(k => { const g = G[k], ws = PW.wallsOf({ isBox: true, h: g.h, box: { w: g.w, wall: g.wall, voidW: g.voidW, voidH: g.voidH } });
    assert.equal(ws.length, 3, k); assert.ok(Math.max(...ws.map(q => q.lam)) <= 15, k + ': ' + ws.map(q => q.lam.toFixed(2)).join(' / ')); });
  const save = W.PSBPhiW; let nBox = 0;
  for (const [name, P0] of Object.entries(TAB_CASES(() => M.defaultProject()))) {
    const Pn = norm(J(P0)), c = W.PSBBridge.cells(Pn)[0], i = W.PSBDesign.cellInputs(Pn, c.k, c.g);
    const A = W.PSBHoldDown.compute(J(i)); W.PSBPhiW = undefined; const B = W.PSBHoldDown.compute(J(i)); W.PSBPhiW = save;
    if (A.error) continue; if (A.phiw.applies) nBox++;
    assert.equal(A.phiw.phi, 1, name); assert.deepEqual(J(A.lim), J(B.lim), name + ': limits');
    assert.deepEqual(J(A.checks), J(B.checks), name + ': checks'); assert.deepEqual(J(A.warns), J(B.warns), name + ': warnings');
  }
  assert.ok(nBox >= 2, 'tab designs with a box beam');
});

test('PHIW 4: open and solid sections: φ_w = 1.0 with the reason', () => {
  const of = girder => { const P = M.newProject(); P.base.girder = girder; if (/NEXT|slab/.test(girder)) P.base.harp.n = 0; P.types = W.PSBBridge.newTypes(P); W.PSBBridge.syncSpans(P); return cell(norm(P), 2).R.phiw; };
  const bt = of('PCI BT-72'); assert.equal(bt.applies, false); assert.equal(bt.phi, 1); assert.match(bt.why, /I-girder/);
  assert.match(of('NEXT 36F').why, /NEXT beam: an open section/);
  const vs = Object.keys(GIRDERS).find(k => GIRDERS[k].deck && GIRDERS[k].voids > 0), ss = Object.keys(GIRDERS).find(k => GIRDERS[k].deck && !(GIRDERS[k].voids > 0));
  assert.match(of(vs).why, /round voids/); assert.match(of(ss).why, /solid slab/);
});

test('PHIW 5: the worked steps st.lim.* = the engine values; 0.45 f′c without φ_w', () => {
  [cell(thinBox(), 2), cell(norm((() => { const P = M.newProject(); P.types = W.PSBBridge.newTypes(P); return P; })()), 2)].forEach(({ i, R }) => {
    const S = W.PSBWorkedStress.stresses(i, R), ids = S.pairs.map(q => q.id);
    ['st.lim.phiw', 'st.lim.srvC1', 'st.lim.srvC2'].forEach(id => assert.ok(ids.includes(id), id));
    if (R.phiw.applies) ['st.lim.lamw.web', 'st.lim.lamw.top', 'st.lim.lamw.bot'].forEach(id => assert.ok(ids.includes(id), id));
    S.pairs.forEach(q => near(q.shown, q.engine, 1e-9 * Math.max(1, Math.abs(q.engine)), q.id));
    const s2 = S.steps.find(s => s.id === 'st.lim.srvC2'); assert.match(s2.sub, new RegExp(`0\\.60\\(${R.phiw.phi === 1 ? '1\\.000' : '0\\.850'}\\)`));
  });
});
