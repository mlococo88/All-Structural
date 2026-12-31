// SBXDG (engineer 2026-12-30; CLAUDE.md §4): the stability bracing force in the diagonals of the cross-frames during deck placement
// (engine/crossframes.js). AASHTO LRFD 10th Ed. C6.7.4.2.2 (p. 6-97) and Figure C6.7.4.2.2-1 (p. 6-98): F_br = M_br/h_b; diagonals F_br L_d/S (X, the
// compression-diagonal system) or 2F_br L_d/S (K). Before: no force in the diagonals. Hand checks below, on the built-in inputs of the Cross-frames module.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';
import { FILES, E } from './gfx-fixture.mjs';

const W = loadShared(...FILES, E('ui/sub.js'), E('ui/constructibility.js'), E('ui/framing.js'), E('ui/gfxa.js')), X = W.SBDCrossframes, J = o => JSON.parse(JSON.stringify(o));
W.SBDReportData.install();
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m || ''} ${a} vs ${b}`);
const run = mut => { const p = J(X.DEF); (mut || (() => {}))(p); const R = X.compute(p, null); assert.equal(R.errors.length, 0); return { R, C: X.checks(R) }; };
const con = R => R.combos.find(c => c.id === 'Con').f, ck = (C, id) => C.find(c => c.id === id), st = (R, id) => R.steps.find(s => s.id === id);

test('SBXDG: hand check: X and K diagonals, S = 114 in, h = 48 in, M_br = 583.84 kip-in', () => {
  // (SBPSB, 2026-12-31: h = 48 in is less than 0.8 of the girder depth, 49.50 in, so C = 3.6; before 2.4)
  // F_br = 583.84/48 = 12.163 kip. X: L_d = √(114² + 48²) = 123.69 in, 12.163(123.69)/114 = 13.198 kip.
  // K: L_d = √(57² + 48²) = 74.52 in, 2(12.163)(74.52)/114 = 15.902 kip
  [['X', 123.693, 13.198], ['Kb', 74.518, 15.902], ['Kt', 74.518, 15.902]].forEach(([type, Ld, F]) => { const { R, C } = run(p => { p.type = type; }); near(R.S, 114, 1e-9); near(R.h, 48, 1e-9); near(R.SB.Mbr, 583.839, 0.001);
    con(R).forEach(q => { if (q.e.k === 'diag') { near(q.e.L, Ld, 0.001); near(q.br, F, 0.001, type); } else near(q.br, 12.163, 0.001, `${type} ${q.e.lbl}`); near(q.T, q.br, 1e-12); near(q.Cc, q.br, 1e-12); });
    // the design force, the check, the worked steps
    const d = R.mem.diag, it = ck(C, 'CF7').items.find(i => /^Diagonal/.test(i.loc)); near(d.Cu, F, 0.001); assert.equal(d.cC, 'Con'); near(it.demand, F, 0.001); assert.equal(it.step, 'cf.sb.Fd');
    near(ck(C, 'CF1').items.find(i => /^Diagonal/.test(i.loc)).r, F / d.Pr, 1e-4); near(ck(C, 'CF4').items.find(i => /^Diagonal/.test(i.loc)).demand, F, 0.001);
    near(st(R, 'cf.sb.Fbr').value, 12.163, 0.001); near(st(R, 'cf.sb.Fd').value, F, 0.001); assert.match(st(R, 'cf.sb.Fd').ref, /C6\.7\.4\.2\.2/); assert.equal(st(R, 'cf.sb.Fd').sub, `${type === 'X' ? '' : '2'}(12.16)\\left(\\frac{${Ld.toFixed(2)}}{114.00}\\right)`); assert.match(ck(C, 'CF7').note, type === 'X' ? /F_br L_d\/S each\. Assumption: both diagonals of the X act/ : /2F_br L_d\/S each \(K frame\)/); });
  // before: the wind force alone, 0.69511(3.6617) = 2.545 kip (X)
  near(Math.max(...run().R.combos.find(c => c.id === 'StrIII').f.filter(q => q.e.k === 'diag').map(q => q.Cc)), 2.545, 0.001);
});

test('SBXDG: the diagonals balance M_br at both girders: the shear 2M_br/S and the couple M_br/h at each end', () => {
  // vertical parts: X, two diagonals at each girder (one down at the top, one down at the bottom): 2F(h/L_d) = 2M_br/S; K, one diagonal: F(h/L_d) = 2M_br/S.
  // horizontal part of a diagonal at a girder: X F(S/L_d) = F_br, both chord joints balanced without the chords; K F(S/2)/L_d = F_br
  ['X', 'Kb', 'Kt'].forEach(type => { const { R } = run(p => { p.type = type; }), q = con(R).find(x => x.e.k === 'diag'), M = R.SB.Mbr, k = type === 'X' ? 2 : 1;
    near(k * q.br * R.h / q.e.L, 2 * M / R.S, 1e-9, `${type} shear`); near(q.br * (R.S / k * (type === 'X' ? 2 : 0.5)) / q.e.L, M / R.h, 1e-9, `${type} couple`); });
});

test('SBXDG: entered forces: "Add to computed" adds the bracing force, "Replace computed" leaves it out; the check off: none; diaphragms unchanged', () => {
  const u = p => { p.user.Con = { top: 0, bot: 0, diag: 3 }; }, A = run(u).R.mem.diag; near(A.Tu, 16.198, 0.001); near(A.Cu, 10.198, 0.001);
  const Z = run(p => { u(p); p.userMode = { StrI: 'add', Con: 'replace' }; }); con(Z.R).filter(q => q.e.k === 'diag').forEach(q => { assert.equal(q.T, 3); assert.equal(q.Cc, 0); }); assert.equal(st(Z.R, 'cf.sb.Fd'), undefined);
  const N = run(p => { p.sb.on = 'no'; }); con(N.R).forEach(q => assert.equal(q.T, 0)); assert.equal(st(N.R, 'cf.sb.Fd'), undefined);
  const D = run(p => { p.dia.on = 'yes'; }); assert.equal(st(D.R, 'cf.sb.Fd'), undefined); assert.equal(st(D.R, 'cf.sb.Fbr'), undefined); assert.ok(!ck(D.C, 'CF7') && ck(D.C, 'CFD'));
  near(ck(D.C, 'CFD').items.find(i => /^Shear from the brace/.test(i.loc)).demand, 2 * D.R.SB.Mbr / 114, 1e-9);
});

test('SBXDG: the Cross-frames tab and the Report work the diagonal force; every CF7 item has its step', () => {
  const P = W.SBDModel.defaultProject(), B = W.SBDFramingUI.build({ P, g: 0 }), ids = new Set(B.R.steps.map(s => s.id)); ck(B.C, 'CF7').items.forEach(i => assert.ok(ids.has(i.step), i.step));
  const secs = JSON.stringify(W.SBDReportBuild.model(W.SBDReportData.compute(P, 0, { want: { an: true, frm: true, cf: true } }), {}).sections);
  assert.ok(secs.includes('Stability bracing force in each diagonal')); assert.ok(secs.includes('the compression-diagonal system')); assert.ok(!/tension-only diagonal/.test(secs));
});
