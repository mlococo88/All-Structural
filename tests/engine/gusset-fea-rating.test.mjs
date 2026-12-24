// Gusset Plate Rating.html, finite element analysis option (GPFEA, 2026-12-24): the jobs made from the inputs and the rating factors made from the
// results (GPR.compute(P, { fea })). The page's own engine (the GPR block) runs here in a vm context; the analysis itself (shared/gusset-fea.js) is
// tested in gusset-fea.test.mjs and gusset-fea-joints.test.mjs, so most tests here hand the engine a made-up result with a known factor on the live
// load at failure and check the rating against hand values. The last test runs the real solver on the default joint.
//
// Worked check case (default joint, LRFR, HL-93, reference member L2-U1: DC -150, DW -24, LL+IM -150 kip):
//   R_DL = 1 - 0.10 (174/150 - 1)/5 = 0.99680; phi_t = 0.90 (0.90)(0.99680) = 0.807408
//   factored dead 1.25(150) + 1.50(24) = 223.5; live 1.75(150) = 262.5 kip
//   failure at 1.20 x the factored live load: P_n = (223.5 + 1.20 x 262.5)/0.807408 = 666.95 kip
//   Inventory RF = (0.90 x 0.99680 x 0.90 x 666.95 - 223.5)/262.5 = 1.200; Operating 315/202.5 = 1.5556
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test, ROOT, loadShared } from './harness.mjs';

const GPR = (() => { const h = fs.readFileSync(path.join(ROOT, 'Gusset Plate Rating.html'), 'utf8'), a = h.indexOf('const GPR = (function () {'), z = "if (typeof module !== 'undefined' && module.exports) module.exports = GPR;", b = h.indexOf(z);
  assert.ok(a > 0 && b > a, 'GPR block found'); const c = { module: { exports: {} }, console, Math, JSON }; vm.createContext(c); vm.runInContext(h.slice(a, b) + z, c); return c.module.exports; })();
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`), J = x => JSON.parse(JSON.stringify(x));
const proj = (fea, f) => { const P = GPR.defaults(); if (fea) P.fea = { on: true, use: 'add', mesh: 'normal', gap: '', imp: '', ...fea }; if (f) f(P); return GPR.normalize(P); };
/* a made-up result: failure at lam in the last stage (or in the dead load stage) */
const made = (lam, mode = 'peak', stage) => (k, job) => ({ ms: 1, out: { mesh: { stats: { elements: 100 } }, results: job.cases.map((c, n) => ({ mode, lam: typeof lam === 'function' ? lam(job, n) : lam, stage: stage ?? c.stages.length - 1, hist: [], faces: [], members: job.model.members.map(() => ({ w: 0.1 })) })) } });
const fea = R => R.checks.find(c => c.id === 'FEA'), rf = R => fea(R).rf.map(r => r && !r.err ? r.RF : r && r.err ? 'err' : null);

test('option off (absent, or on = false): no job, no check, the same results as without it', () => {
  const A = GPR.compute(proj()); assert.equal(GPR.defaults().fea, undefined); assert.equal(A.fea, undefined); assert.equal(fea(A), undefined);
  let asked = 0; const B = GPR.compute(proj({ on: false }), { fea: () => { asked++; } }); assert.equal(asked, 0); assert.deepEqual(J({ ...B, P: 0 }), J({ ...A, P: 0 }));
  near(A.gov[0].r.RF, 1.249, 5e-4, 'governing hand check'); });

test('on without a result: every case incomplete, one job for each method and live load column', () => {
  const R = GPR.compute(proj({}), {}); assert.equal(J(rf(R)).join(), 'err,err,err,err'); assert.ok(R.gov.every(g => g.inc && g.inc.length)); assert.deepEqual(J(R.fea.cases.map(q => [q.meth, q.k, q.js])), [['lrfr', 0, [0, 1]], ['lfr', 1, [2, 3]]]); assert.equal(R.fea.done, false); });

test('member forces of the job: factored dead load, then the live load column, over phi_FE phi_c phi_s R_DL', () => {
  const R = GPR.compute(proj({}), {}), q = R.fea.cases[0], phi = 0.9 * 0.9 * (1 - 0.1 * (174 / 150 - 1) / 5), S = q.job.cases[0].stages, i = R.P.members.findIndex(m => m.id === 'L2-U1');
  assert.equal(q.ref, i); near(q.phi, phi, 1e-9, 'phi_t'); assert.equal(S.length, 2); near(S[0].N[i], -223.5 / phi, 1e-6, 'dead'); near(S[1].N[i], -262.5 / phi, 1e-6, 'live');
  const f = R.fea.cases[1]; near(f.phi, 0.9, 1e-12, 'LFR phi'); near(f.job.cases[0].stages[1].N[i], -2.17 * 115 / 0.9, 1e-6, 'LFR live'); near(f.job.cases[0].stages[0].N[i], -1.3 * 174 / 0.9, 1e-6, 'LFR dead'); });

test('rating factor from the factor on the live load at failure (worked check case)', () => {
  const R = GPR.compute(proj({}), { fea: made(1.2) }), q = R.fea.cases[0], r = rf(R); near(q.P, (223.5 + 1.2 * 262.5) / 0.807408, 1e-3, 'P_n'); near(q.P, 666.95, 0.01, 'P_n'); near(r[0], 1.2, 1e-9, 'Inventory'); near(r[1], 1.2 * 1.75 / 1.35, 1e-9, 'Operating');
  near(r[2], 1.2, 1e-9, 'LFR Inventory'); near(r[3], 1.2 * 2.17 / 1.3, 1e-9, 'LFR Operating'); assert.equal(R.gov[0].c.id, 'FEA'); assert.equal(R.gov[2].c.id, 'FEA');
  const H = GPR.compute(proj({}), { fea: made(3) }); assert.equal(H.gov[0].c.id, 'SP3-Y'); near(H.gov[0].r.RF, 1.249, 5e-4, 'additional check: the lowest governs'); });

test('the rating factor does not depend on the reference member; phi_FE scales the applied forces', () => {
  const R = GPR.compute(proj({}, P => { P.code.phiFE = 0.8; }), { fea: made(1.1) }), q = R.fea.cases[0]; near(q.phi, 0.8 * 0.9 * 0.9968, 1e-9, 'phi_t'); near(rf(R)[0], 1.1, 1e-9, 'RF');
  R.P.members.forEach((m, i) => { const d = Math.sign(q.LL[i]), C = 0.9 * 0.9968 * 0.8 * d * (q.Dt[i] + 1.1 * q.g0 * q.LL[i]) / q.phi; near((C - d * q.Dt[i]) / (q.g0 * Math.abs(q.LL[i])), 1.1, 1e-9, m.id); }); });

test('in place of the hand checks: shear yielding, Whitmore yielding and buckling are not rated, everything else is', () => {
  const A = GPR.compute(proj({}), { fea: made(3) }), B = GPR.compute(proj({ use: 'lieu' }), { fea: made(3) }), ls = c => c.ls;
  const out = B.checks.filter(c => c.replFea), set = ['wy', 'wb', 'bcc', 'pvy', 'spy']; assert.ok(out.length >= 8); assert.ok(out.every(c => set.includes(ls(c)) && c.rf.every(r => !r))); assert.ok(B.checks.filter(c => set.includes(ls(c)) && !c.na).every(c => c.replFea));
  B.checks.filter(c => !c.replFea).forEach(c => { const a = A.checks.find(x => x.id === c.id); assert.deepEqual(J(c.rf.map(r => r && r.RF)), J(a.rf.map(r => r && r.RF)), c.id); }); assert.ok(B.checks.some(c => c.ls === 'wf' && c.rf.some(r => r)) && B.checks.some(c => c.ls === 'pvu' && c.rf.some(r => r)) && B.checks.some(c => c.ls === 'fs' && c.rf.some(r => r)) && B.checks.some(c => c.ls === 'bs' && c.rf.some(r => r)));
  assert.notEqual(B.gov[0].c.id, 'SP3-Y'); assert.ok(B.gov[0].r.RF > A.gov[0].r.RF); assert.deepEqual(J(A.fea.cases.map(q => q.key)), J(B.fea.cases.map(q => q.key)), 'the use of the result does not change the job');
  const N = GPR.compute(proj({ use: 'lieu' }), {}); assert.ok(N.gov.every(g => g.inc && g.inc.length), 'no result: incomplete, also in place of the hand checks'); });

test('failure under the dead load: negative rating factor; no failure up to the cap: a lower bound', () => {
  const R = GPR.compute(proj({}), { fea: made(0.8, 'peak', 0) }), q = R.fea.cases[0]; assert.equal(q.deadF, true); near(q.P, 0.8 * 223.5 / 0.807408, 1e-3, 'P_n'); near(rf(R)[0], (0.8 * 223.5 - 223.5) / 262.5, 1e-9, 'RF');
  const C = GPR.compute(proj({}), { fea: made(10, 'cap') }); assert.equal(C.fea.cases[0].bound, true); near(rf(C)[0], 10, 1e-9, 'RF');
  const N = GPR.compute(proj({}), { fea: made(1.5, 'noconv') }); assert.ok(N.warnings.some(w => /finite element/i.test(String(w)) && /try another mesh/.test(String(w))), 'warning for an analysis that did not finish');
  const X = GPR.compute(proj({}), { fea: (k, j) => { const a = made(1.5, 'noconv')(k, j); a.out.results.forEach(r => { r.members[2].Rmax = 0.98; }); return a; } }); assert.ok(X.warnings.some(w => new RegExp(`fasteners of ${X.P.members[2].id} are at their strength`).test(String(w))), 'exhausted fasteners are named'); });

test('mesh check: the governing analysis again at 1.4 times the element size, a warning above 3 % of the force or 5 % of the rating factor', () => {
  const at = (a, b) => GPR.compute(proj({}), { fea: made(j => j.mesh.f > 0.9 ? b : a) }), R = at(1.2, 1.25), x = R.fea.check; near(R.fea.f, 0.7, 1e-12, 'normal mesh'); near(x.f / R.fea.f, 1.4, 1e-9, 'size'); near(x.P, (223.5 + 1.25 * 262.5) / 0.807408, 1e-3, 'P'); near(x.chg, 0.05 * 262.5 / (223.5 + 1.2 * 262.5), 1e-9, 'change');
  const w = r => r.warnings.filter(s => /mesh/i.test(String(s))).length; near(x.RF0, 1.2, 1e-9, 'RF'); near(x.RF, 1.25, 1e-9, 'RF of the check'); assert.equal(w(R), 0); assert.equal(w(at(1.2, 1.4)), 1);
  /* small rating factor: 0.33 against 0.36 is 7.875/310.1 = 2.5 % of the force and 0.03/0.5 = 6 % of RF */ const y = at(0.33, 0.36); near(y.fea.check.dRF, 0.06, 1e-9, 'change of RF, on 0.5 at least'); assert.ok(y.fea.check.chg < 0.03); assert.equal(w(y), 1); });

test('an analysis that stops with an error: the check cannot be computed and says why', () => {
  const R = GPR.compute(proj({}), { fea: () => ({ error: 'too many unknowns' }) }); assert.ok(rf(R).every(r => r === 'err')); assert.match(String(fea(R).rf[0].err), /too many unknowns/); assert.equal(R.fea.cases[0].state, 'error'); });

test('the key of a job follows what the analysis depends on and nothing else', () => {
  const k = (f, F) => GPR.compute(proj(F || {}, f), {}).fea.cases[0].key, a = k(); assert.equal(k(P => { P.meta.projectName = 'x'; P.meta.joint = 'y'; }), a);
  for (const [n, f, F] of [['plate thickness', P => { P.plates.t = 0.625; }], ['Fy', P => { P.plates.Fy = 33; }], ['force', P => { P.members[2].F.LL[0] *= 1.1; }], ['fastener rows', P => { P.members[2].fast.nR -= 1; }], ['strain limit', P => { P.code.feEps = 0.03; }], ['mesh', null, { mesh: 'fine' }], ['gap', null, { gap: 12 }], ['first bow', null, { imp: 0.2 }], ['member stiffness', P => { P.members[2].fea = { A: 30 }; }]]) assert.notEqual(k(f, F), a, n); });

test('first bow and member stiffness: C6A.6.12.6.11 values, entered values used as given', () => {
  const R = GPR.compute(proj({}), {}), i = R.P.members.findIndex(m => m.id === 'L2-U1'), x = R.fea.imp[i]; near(x.amp, Math.max(1 / 16, Math.min(x.Lf / 150, 0.1 * x.Lg, 0.5)), 1e-9, 'least of the three');
  const m = R.fea.mem[i]; near(m.A, Math.max(...[174 + 150, 174 + 115]) / 20, 1e-9, 'A = 324/20');
  const E = GPR.compute(proj({ imp: 0.3 }, P => { P.members[i].fea = { A: 30, Ii: 900, Io: 400, L: 25 }; }), {}); near(E.fea.imp[i].amp, 0.3, 1e-12, 'bow'); assert.deepEqual(J([E.fea.mem[i].A, E.fea.mem[i].Ii, E.fea.mem[i].Io, E.fea.mem[i].L]), [30, 900, 400, 300]); });

test('first bows: one where the faces are alike and one member is in compression; the other side where the faces differ; the reference member against another one in compression; the lowest result counts', () => {
  const imp = R => J(R.fea.cases[0].job.cases.map(c => c.imp.map(x => Math.sign(x.amp)).join())), two = P => { P.members.find(m => m.id === 'L2-U2').F = { DC: -60, DW: -10, LL: [-60, -45] }; }, loss = P => { P.plates.loss = { mode: 'thk', per: [0, 0.125] }; };
  assert.deepEqual(imp(GPR.compute(proj({}), {})), ['1']); assert.deepEqual(imp(GPR.compute(proj({}, loss), {})), ['1', '-1']); const t = imp(GPR.compute(proj({}, two), {})); assert.equal(t.length, 2); assert.equal(t[0], '1,1'); assert.ok(['1,-1', '-1,1'].includes(t[1])); assert.equal(imp(GPR.compute(proj({}, P => { two(P); loss(P); }), {})).length, 4);
  const R = GPR.compute(proj({}, loss), { fea: made((j, n) => [1.3, 1.1][n]) }); near(rf(R)[0], 1.1, 1e-9, 'lowest'); assert.equal(R.fea.cases[0].pat, 'all members to the other side'); assert.equal(R.fea.check.job.cases.length, 1); assert.equal(Math.sign(R.fea.check.job.cases[0].imp[0].amp), -1, 'mesh check with that bow'); });

test('a member near its own buckling load: warning with pi^2 E I/(0.7 L)^2', () => {
  const w = f => GPR.compute(proj({}, f), { fea: made(1.2) }).warnings.filter(s => /its own elastic buckling load/.test(String(s))); assert.equal(w().length, 0); const a = w(P => { P.members.find(m => m.id === 'L2-U1').fea = { Io: 200 }; }); assert.ok(a.length >= 1); assert.match(String(a[0]), new RegExp((Math.PI ** 2 * 29000 * 200 / (0.7 * 480) ** 2).toFixed(0))); });

test('other joints: one plate, three plates, no live load, method LFR only', () => {
  const one = GPR.compute(proj({}, P => { P.plates.n = 1; P.plates.t = 0.75; }), {}); assert.equal(one.errors.length, 0); assert.ok(one.warnings.some(w => /One gusset plate/.test(String(w)))); assert.equal(one.fea.cases[0].job.model.faces.length, 1);
  const three = GPR.compute(proj({}, P => { P.plates.n = 3; }), {}); assert.equal(three.errors.length, 0); assert.equal(three.fea.cases[0].job.model.faces.length, 2);
  const none = GPR.compute(proj({}, P => { P.members.forEach(m => { m.F.LL = m.F.LL.map(() => 0); }); }), {}); assert.equal(none.errors.length, 0); assert.equal((none.fea.cases || []).length, 0);
  const lfr = GPR.compute(proj({}, P => { P.method = 'lfr'; }), {}); assert.ok(lfr.fea.cases.every(q => q.meth === 'lfr')); });

/* chord cut at the joint (spliced), both chord members in compression */
const cut = P => { P.chord = 'spliced'; P.members.filter(m => m.role === 'chord').forEach(m => { m.F = { DC: -150, DW: 0, LL: [-150, -115] }; }); };
test('a chord cut at the joint: no first bow there, so its compression checks stay rated in place of the hand checks', () => {
  const A = GPR.compute(proj({}, cut), { fea: made(3) }), B = GPR.compute(proj({ use: 'lieu' }, cut), { fea: made(3) }), ch = B.P.members.map((m, i) => i).filter(i => B.P.members[i].role === 'chord'), keep = B.checks.filter(c => c.ls === 'spc' || (c.ls === 'wb' && ch.includes(c.mem)));
  assert.equal(keep.length, 3); keep.forEach(c => { assert.ok(!c.replFea && c.rf.some(r => r), c.id); assert.deepEqual(J(c.rf.map(r => r && r.RF)), J(A.checks.find(x => x.id === c.id).rf.map(r => r && r.RF)), c.id); });
  assert.ok(B.checks.find(c => c.id === 'SPL-TY').replFea && B.checks.find(c => c.id === 'L2-U1-WB').replFea); assert.ok(B.fea.cases.every(q => q.bow.every(i => !ch.includes(i)))); });

test('R_DL: the lowest of all members whose force goes through the plates, tension too; not the continuous chord, not a member under 10 % of the largest force; no live load: 0.90', () => {
  const at = (F, f) => GPR.compute(proj({}, P => { P.members.find(m => m.id === 'L2-U1').F = { DC: -60, DW: 0, LL: [-120, -92] }; P.members.find(m => m.id === 'L2-U3').F = F; if (f) f(P); }), {}).fea.cases[0];
  /* U1: 60/120, no reduction; U3 in tension: 430/70 = 6.14, R_DL = 0.90 */
  const q = at({ DC: 430, DW: 0, LL: [70, 54] }); near(q.Rdl, 0.9, 1e-12, 'R_DL'); near(q.phi, 0.9 * 0.9 * 0.9, 1e-12, 'phi_t');
  near(at({ DC: 210, DW: 0, LL: [70, 54] }).Rdl, 1 - 0.1 * (3 - 1) / 5, 1e-12, '210/70 = 3'); near(at({ DC: 210, DW: 0, LL: [0, 0] }).Rdl, 0.9, 1e-12, 'no live load'); near(at({ DC: 15, DW: 0, LL: [2, 2] }).Rdl, 1, 1e-12, 'small force');
  const c = at({ DC: 60, DW: 0, LL: [120, 92] }, P => { cut(P); P.members.filter(m => m.role === 'chord').forEach(m => { m.F.DC = -600; }); }); near(c.Rdl, 1 - 0.1 * (4 - 1) / 5, 1e-12, 'chord cut at the joint, 600/150 = 4'); assert.equal(GPR.compute(proj({}, P => { P.method = 'lfr'; }), {}).fea.cases[0].Rdl, 1); });

test('wrong entries stop the rating like other overrides; blank ones are estimated', () => {
  const E = (F, f) => J(GPR.compute(proj(F, f), {}).errors); assert.deepEqual(E({}), []); assert.match(E({ gap: '1O.5' }).join(), /clear distance between the plates/); assert.match(E({ imp: -0.1 }).join(), /first bow/); for (const [k, t] of [['A', 'area A'], ['Ii', 'I in plane'], ['Io', 'I out of plane'], ['L', 'length']]) for (const v of ['55,0', 0, '12e']) assert.match(E({}, P => { P.members[1].fea = { [k]: v }; }).join(), new RegExp('Member 2 .*finite element analysis.*' + t), k + ' ' + v);
  assert.match(E({}, P => { P.code.feEps = 0; }).join(), /feEps/); assert.deepEqual(J(GPR.compute(proj({ on: false, gap: 'x' })).errors), [], 'option off: not read'); });

test('labels are not part of the job: new names of members and columns keep the key; a message of the solver gets the label', () => {
  const k = f => GPR.compute(proj({}, f), {}).fea.cases.map(q => q.key).join(); assert.equal(k(P => { P.members[2].id = 'DIAG-9'; P.ll[0].name = 'x'; }), k()); const R = GPR.compute(proj({}), { fea: () => ({ error: 'member #3: no fasteners' }) }); assert.ok(String(fea(R).rf[0].err).includes(`member ${R.P.members[2].id}: no fasteners`)); });

test('no result yet is told apart from an error; a missing mesh check and the coarse mesh give a warning', () => {
  const a = GPR.compute(proj({}), {}), b = GPR.compute(proj({}), { fea: () => ({ error: 'x' }) }); assert.ok(a.incomplete.length && a.incomplete.every(x => x.wait)); assert.ok(b.incomplete.length && b.incomplete.every(x => !x.wait));
  const w = (R, re) => R.warnings.filter(x => re.test(String(x))).length, half = (k, j) => j.mesh.f > 0.9 ? null : made(1.2)(k, j); assert.equal(w(GPR.compute(proj({}), { fea: half }), /mesh check has no result/), 1); assert.equal(w(GPR.compute(proj({}), { fea: made(1.2) }), /mesh/), 0); assert.equal(w(GPR.compute(proj({ mesh: 'coarse' }), { fea: made(1.2) }), /coarse mesh is a preview/), 1); });

test('a fastener that fails first, or no failure: a lower limit for the plates, marked as such; an Inventory value set by fasteners is explained', () => {
  const S = GPR.compute(proj({}), { fea: made(0.6, 'slip') }), w = S.warnings.map(String).filter(x => /fasteners fail before the plates/.test(x)); assert.equal(w.length, 2); assert.match(w.find(x => /LRFR/.test(x)), /6A\.6\.12\.2/); assert.ok(!/6A\.6\.12\.2/.test(w.find(x => /, LFR/.test(x))));
  assert.ok(fea(S).rf.every(r => r.bound) && S.gov[0].r.bound); assert.ok(fea(GPR.compute(proj({}), { fea: made(1.2) })).rf.every(r => !r.bound)); assert.ok(fea(GPR.compute(proj({}), { fea: made(1.2, 'strain') })).rf.every(r => !r.bound)); });

test('in place of the hand checks, but no live load: no analysis, so the hand checks are not set aside and the dead load warnings stay', () => {
  const f = P => { P.plates.t = 0.1875; P.members.forEach(m => { m.F.LL = m.F.LL.map(() => 0); }); }, a = GPR.compute(proj({}, f), {}), b = GPR.compute(proj({ use: 'lieu' }, f), {}); assert.ok(a.deadOver.length > 0); assert.equal(b.deadOver.length, a.deadOver.length); assert.ok(b.checks.every(c => !c.replFea));
  /* live load in the LRFR column only: no LFR analysis, so the LFR dead load entries stay */ const h = P => { P.plates.t = 0.1875; P.members.forEach(m => { m.F.LL[1] = 0; }); }, n = (u, m) => { const R = GPR.compute(proj({ use: u }, h), {}); return R.deadOver.filter(o => R.cases[o.j].meth === m).length; }; assert.ok(n('add', 'lfr') > 0); assert.equal(n('lieu', 'lfr'), n('add', 'lfr')); assert.equal(n('lieu', 'lrfr'), 0); });

test('estimated member stiffness: I not less than 2 Pm (KL)^2/(pi^2 E), Pm = strength of its fasteners in the model, so no estimated member buckles before they fail', () => {
  const R = GPR.compute(proj({}, P => { P.members.forEach(m => { ['DC', 'DW'].forEach(k => { m.F[k] = -m.F[k]; }); m.F.LL = m.F.LL.map(x => -x); }); }), { fea: made(1.2) }), i = R.P.members.findIndex(m => m.id === 'L2-U2'), q = R.fea.mem[i], n = R.G[i].holes.length * 2;   /* two faces */
  near(q.Im, 2 * n * q.Ru * (0.7 * 480) ** 2 / (Math.PI ** 2 * 29000), 1e-6, 'I'); assert.equal(q.Io, Math.max(q.Im, q.A * (q.rg[1] * q.d) ** 2)); assert.ok(q.Io >= q.Im && q.Ii >= q.Im && q.Im > 32, 'I = 32 in4 from the size and the force alone'); assert.ok(!R.warnings.some(w => /its own elastic buckling load/.test(String(w))), 'no member near its own buckling load');
  const E = GPR.compute(proj({}, P => { P.members[i].fea = { Io: 40 }; }), {}); assert.equal(E.fea.mem[i].Io, 40, 'an entered value is used as given'); });

test('a web member that comes into compression only above the factored live load gets its first bow and small elements too', () => {
  const at = LL => GPR.compute(proj({}, P => { P.members.find(m => m.id === 'L2-U2').F = { DC: 80, DW: 0, LL: [LL, 0] }; }), {}), id = (R, L) => J(L.map(i => R.P.members[i].id)).join();
  /* least dead load factor 0.90: 0.90 x 80 = 72 against 1.75 x 20 = 35 (37 kip tension), at 10 x 35 = 350 in compression; 1.75 x 4 x 10 = 70: tension all the way */ const a = at(-20), b = at(-4); near(a.fea.cases[0].N[a.P.members.findIndex(m => m.id === 'L2-U2')], 37, 1e-9, 'factored force'); assert.equal(id(a, a.fea.cases[0].bow), 'L2-U1,L2-U2'); assert.equal(id(a, a.fea.comp), 'L2-U1,L2-U2'); assert.equal(id(b, b.fea.cases[0].bow), 'L2-U1'); assert.equal(id(b, b.fea.comp), 'L2-U1'); });

test('estimated I of a chord: from its largest compression up to ten times the live load; one that ends at the joint is limited by its fasteners', () => {
  const neg = P => { P.members.forEach(m => { ['DC', 'DW'].forEach(k => { m.F[k] = -m.F[k]; }); m.F.LL = m.F.LL.map(x => -x); }); P.method = 'lrfr'; }, R = GPR.compute(proj({}, neg), {}), i = R.P.members.findIndex(m => m.id === 'L1-L2'), q = R.fea.mem[i], N = (1.25 * 700 + 1.5 * 110 + 10 * 1.75 * 560) / R.fea.cases[0].phi;
  near(q.Pm, N, 1e-6, 'compression'); near(q.Im, 2 * N * 480 ** 2 / (Math.PI ** 2 * 29000), 1e-6, 'I'); assert.equal(R.fea.model.members[i].Io, q.Io); assert.ok(q.Io >= q.Im); assert.ok(!R.warnings.some(w => /no first bow of the plates at a chord end/.test(String(w))), 'continuous chord'); assert.equal(GPR.compute(proj({}), {}).fea.mem[i].Im, 0, 'tension');
  const C = GPR.compute(proj({}, P => { neg(P); P.chord = 'spliced'; }), {}), c = C.fea.mem[i]; near(c.Pm, C.G[i].holes.length * 2 * c.Ru, 1e-6, 'fasteners'); assert.ok(C.warnings.some(w => /L1-L2 and L2-L3 end at the joint and are in compression: the model has no first bow/.test(String(w)))); });

test('first bows to two sides: the member with the largest compression against the others, also where the reference member is in tension', () => {
  /* live load: L2-U3 in tension; L2-U1 and L2-U2 come into compression at a higher live load only */ const R = GPR.compute(proj({}, P => { const F = { 'L2-U1': { DC: 300, DW: 0, LL: [-100, -80] }, 'L2-U2': { DC: 100, DW: 0, LL: [-50, -40] }, 'L2-U3': { DC: 100, DW: 0, LL: [150, 115] } }; P.members.forEach(m => { if (F[m.id]) m.F = F[m.id]; }); }), {}), q = R.fea.cases[0], id = i => R.P.members[i].id;
  assert.equal(id(q.ref), 'L2-U3'); assert.equal(id(q.piv), 'L2-U1'); assert.deepEqual(J(q.job.cases.map(c => c.imp.map(x => id(x.i) + Math.sign(x.amp)).join())), ['L2-U11,L2-U21', 'L2-U11,L2-U2-1']); });

test('no failure up to ten times the live load: a lower limit that stays in the choice of the governing check', () => {
  const small = P => { P.members.forEach(m => { m.F.LL = m.F.LL.map(x => x * 0.05); }); }, A = GPR.compute(proj(null, small)), R = GPR.compute(proj({}, small), { fea: made(10, 'cap') }); assert.ok(A.gov[0].r.RF > 10); assert.equal(R.gov[0].c.id, 'FEA'); near(rf(R)[0], 10, 1e-9, 'RF'); assert.ok(R.gov[0].r.bound); });

test('reference member whose force at failure still acts against its live load: another one is shown, with the same rating factor; none: D/C = 1/RF where C is negative', () => {
  const at = f => GPR.compute(proj({}, f), { fea: made(0.15) }), u1 = P => { P.members.find(m => m.id === 'L2-U1').F = { DC: 60, DW: 0, LL: [-150, -115] }; }, O = at(u1), o = O.fea.cases[0]; assert.equal(O.P.members[o.ref].id, 'L2-U3'); assert.ok(o.P > 0 && fea(O).rf[0].DCr > 1); near(fea(O).rf[0].RF, 0.15, 1e-9, 'RF of L2-U3');
  const R = at(P => { u1(P); P.members.forEach(m => { if (m.id !== 'L2-U1') m.F.LL = [0, 0]; }); }), q = R.fea.cases[0], r = fea(R).rf[0]; assert.equal(R.P.members[q.ref].id, 'L2-U1'); assert.ok(q.P < 0); near(r.RF, 0.15, 1e-9, 'RF'); near(r.DCr, 1 / 0.15, 1e-9, 'D/C');
  const T = at(P => { P.members.find(m => m.id === 'L2-U1').F = { DC: 60, DW: 0, LL: [-150, -115] }; P.members.find(m => m.id === 'L2-U2').F = { DC: -40, DW: 0, LL: [-50, -40] }; }), t = T.fea.cases[0]; assert.equal(T.P.members[t.ref].id, 'L2-U2'); near(fea(T).rf[0].RF, 0.15, 1e-9, 'RF of the other member'); assert.ok(fea(T).rf[0].DCr > 1); });

/* GPFEA-CMP. By hand, default joint, LRFR, as force of L2-U1 (factored dead 223.5, live 262.5 kip; phi_c phi_s R_DL = 0.90 x 0.9968 = 0.89712):
     analysis at 1.20: phi_t P_n = 223.5 + 1.20 (262.5) = 538.5; P_n = 538.5 / (0.90 x 0.89712) = 666.95
     SP3-Y (shear along the chord, L2-U1 at 50 degrees, 0.58 (36)(0.88) 21.5 x 1.0 = 395.05 kip, phi 1.00): P_n = 395.05 / cos 50 = 614.59; x 0.89712 = 551.36; analysis / check 1.085 and 0.977
     L2-U1-WB (acts on L2-U1 itself, phi 0.95): P_n = R_n = 730.84; x 0.95 x 0.89712 = 622.88
     L2-U2-WY (dead 1.25 (40) + 1.50 (6) = 59, live 1.75 (55) = 96.25; phi 0.95, R_DL 1.00; R_n = 761.97): RF = (0.95 x 0.90 x 761.97 - 59)/96.25 = 6.1557; L2-U1 then has 223.5 + 6.1557 (262.5) = 1839.4; / 0.855 = 2151.3 */
test('strength of the analysis beside the hand checks, as force of the reference member: hand values, LRFR and LFR', () => {
  const R = GPR.compute(proj({}, P => { P.method = 'both'; }), { fea: made(1.2) }), X = GPR.feaCompare(R, R.fea.cases.find(q => q.meth === 'lrfr')), at = (Y, id) => Y.hand.find(x => x.c.id === id), row = (x, w) => ['Rn', 'phi', 'k', 'Pn', 'Pr'].forEach(k => near(x[k], w[k], k === 'k' ? 1e-5 : 0.06, `${x.c.id} ${k}`));
  row(X.fe, { Rn: 666.95, phi: 0.9, k: 0.89712, Pn: 666.95, Pr: 538.5 }); row(at(X, 'SP3-Y'), { Rn: 395.05, phi: 1, k: 0.89712, Pn: 395.05 / Math.cos(50 * Math.PI / 180), Pr: 551.36 }); row(at(X, 'L2-U1-WB'), { Rn: 730.84, phi: 0.95, k: 0.89712, Pn: 730.84, Pr: 622.88 }); row(at(X, 'L2-U2-WY'), { Rn: 761.97, phi: 0.95, k: 0.9, Pn: 2151.3, Pr: 1839.4 });
  assert.equal(X.low.c.id, 'SP3-Y'); near(X.fe.Pn / X.low.Pn, 1.085, 5e-4, 'nominal ratio'); near(X.fe.Pr / X.low.Pr, 0.977, 5e-4, 'factored ratio'); X.fe.RF.forEach((r, k) => near(r, [1.2, 1.2 * 1.75 / 1.35][k], 1e-9, 'RF')); near(X.low.RF[1], X.low.RF[0] * 1.75 / 1.35, 1e-9, 'RF Operating');
  /* sorted by rating factor; every check the analysis can stand in for that has a rating factor, and no other */ const ids = X.hand.map(x => x.c.id), want = R.checks.filter(c => ['wy', 'wb', 'bcc', 'pvy', 'spy'].includes(c.ls) && c.rf[0]).sort((a, b) => a.rf[0].RF - b.rf[0].RF).map(c => c.id); assert.deepEqual(J(ids), J(want)); assert.ok(ids.length >= 6);
  /* LFR: phi_FE 0.90 against 1.00, no other factor; L2-U1: 1.3 (174) = 226.2 */ const Y = GPR.feaCompare(R, R.fea.cases.find(q => q.meth === 'lfr')); assert.ok([Y.fe, ...Y.hand].every(x => x.k === 1)); near(at(Y, 'SP3-Y').Pn, 614.59, 0.06, 'LFR SP3-Y'); near(at(Y, 'SP3-Y').Pr, 614.59, 0.06, 'LFR SP3-Y, factored'); near(at(Y, 'L2-U1-WB').Pn, at(Y, 'L2-U1-WB').Rn, 1e-6, 'LFR WB'); near(at(Y, 'L2-U1-WB').phi, 1, 1e-9, 'LFR phi_cg (L6B.2.6.4)'); near(at(Y, 'L2-U1-WB').Rn, 674.6, 0.06, 'LFR WB with the 0.85 of the strength equation (0.85 x 793.7)'); near(Y.fe.Pr, 0.9 * Y.fe.Pn, 1e-9, 'LFR analysis'); });

test('the same comparison: checks that fail under the dead load, in place of the hand checks, a check that cannot be computed, no result', () => {
  const thin = P => { P.method = 'lrfr'; P.plates.t = 0.25; }, X = (R => GPR.feaCompare(R, R.fea.cases[0]))(GPR.compute(proj({}, thin), { fea: made(0.65, 'peak', 0) })), wb = X.hand[0]; assert.equal(wb.c.id, 'L2-U1-WB'); assert.ok(wb.dead && wb.RF[0] < 0 && X.fe.dead); near(wb.Pn, wb.Rn, 1e-6, 'acts on the reference member: P_n = R_n under dead load too'); near(X.fe.Pr, 0.65 * 223.5, 1e-6, 'share of the dead load');
  const both = u => (R => GPR.feaCompare(R, R.fea.cases[0]))(GPR.compute(proj({ use: u }, P => { P.method = 'lrfr'; }), { fea: made(1.2) })), v = Y => J(Y.hand.map(x => [x.c.id, x.Pn, x.Pr, ...x.RF])); assert.deepEqual(v(both('lieu')), v(both('add')));
  const B = GPR.compute(proj({}, P => { P.method = 'lrfr'; P.members[2].bcc.on = '1'; }), { fea: made(1.2) }), b = GPR.feaCompare(B, B.fea.cases[0]); assert.equal(b.hand[0].c.id, 'L2-U1-BCC'); assert.match(b.hand[0].err, /Basic corner check/); assert.equal(b.low, b.hand[1]); assert.ok(!b.hand.some(x => x.c.id === 'L2-U1-WB'), 'replaced by the basic corner check');
  /* reference member in compression from live load but tension from dead load: the sign stays (positive = sense of its live load) */ const O = GPR.compute(proj({}, P => { P.method = 'lrfr'; P.chord = 'spliced'; [[/U1/, -150, -24, 150], [/U3/, 150, 24, -150]].forEach(([r, d, w, l]) => { const m = P.members.find(x => r.test(x.id)); m.F.DC = d; m.F.DW = w; m.F.LL = [l]; }); }), { fea: made(1.2) }), o = GPR.feaCompare(O, O.fea.cases[0]), t = o.low; assert.equal(t.c.id, 'SPL-TY'); near(t.Pr, -t.r.C / t.r.Dt * (0.9 * 150 + 0.65 * 24), 0.01, 'share of a dead load of the other sense'); assert.ok(t.Pn < 0);
  /* dead load failure and every live load against its dead load: no rating factor, but the values that the plots use are there */ const U = GPR.compute(proj({}, P => { P.method = 'lrfr'; P.plates.t = 0.25; P.members.forEach(m => { m.F.LL = m.F.LL.map(x => -x); }); }), { fea: made(0.89, 'peak', 0) }), u = U.fea.cases[0]; assert.match(u.err, /no member has dead and live load of the same sense/); assert.ok(u.r && Number.isInteger(u.sway) && u.P > 0); near(u.P, 0.89 * Math.abs(u.Dt[u.ref]) / u.phi, 1e-9, 'force at failure'); assert.equal(rf(U)[0], 'err'); assert.equal(GPR.feaCompare(U, u).fe, null);
  const N = GPR.compute(proj({}, P => { P.method = 'lrfr'; }), {}); assert.equal(GPR.feaCompare(N, N.fea.cases[0]).fe, null); });

test('default joint with the real solver (coarse mesh): the plates fail in L2-U1 near 661 kip, below the hand value of SP3-Y', () => {
  const F = loadShared('plate-fea.js', 'gusset-fea.js').SharedGussetFea, C = new Map(), look = (k, job) => { if (!C.has(k)) C.set(k, job.mesh.f > 1.2 ? { msg: 'skipped' } : { out: F.run(J(job)) }); return C.get(k).out ? C.get(k) : null; };
  const R = GPR.compute(proj({ mesh: 'coarse' }, P => { P.method = 'lrfr'; }), { fea: look }), q = R.fea.cases[0]; near(q.P, 661, 7, 'P_n'); assert.equal(q.r.mode, 'peak'); near(rf(R)[0], (0.807408 * q.P - 223.5) / 262.5, 1e-6, 'RF'); assert.ok(rf(R)[0] < 1.249 && rf(R)[0] > 1.1); });
