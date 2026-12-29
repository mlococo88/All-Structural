// apps/ps-bridge XCAP-PS (engineer 2026-12-29: "Per foot of width. Yep, agreed. Yeah, let's make that change"; CLAUDE.md §4): AASHTO LRFD 10th Ed.
// Art. 2.5.2.7.1, the exterior beam's load-carrying capacity not less than the interior beam's (ui/extcap.js), as the Steel Bridge app's SBEXC
// (tests/engine/sb-ext-cap.test.mjs). The exterior beam is put in the interior girder's place. Made-up bridges, hand checks in the comments.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';
import { TAB_CASES } from './psbridge-tab-cases.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge'), page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const files = [...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => m[1]);
const W = loadShared(...files.map(f => path.join(APP, f))), M = W.PSBModel, B = W.PSBBridge, D = W.PSBDesign, X = W.PSBExtCap;
const J = v => JSON.parse(JSON.stringify(v)), row = (n, y, nd = 0, dbnd = 0) => ({ n, y, nd, dbnd });
const near = (a, b, t = 0.05, m = '') => assert.ok(Math.abs(a - b) <= t, `${m} ${a} vs ${b}`);
const eng = inp => W.PSBHoldDown.compute(J(inp));
const EXT = P => P.types.findIndex(T => /^Exterior/.test(T.label)), INT = P => P.types.findIndex(T => /^Interior/.test(T.label));
/* a new project (5 PCI BT-72 at 9 ft, one 120 ft span) changed by f; then the exterior type's own inputs changed by fe */
function bridge(f, fe) { const P = M.newProject(); if (f) f(P); B.syncSpans(P); P.types.forEach((T, k) => { if (!/^Exterior/.test(T.label) || !fe) return; const e = B.effBase(P, k); fe(e); P.types[k].ovr = B.diffOvr(P.base, e); }); return P; }

test('XCAP-PS: hand check, two strands fewer and stirrups at 20 in outside: less moment and less shear', () => {
  const P = bridge(null, e => { e.rows[2].n = 6; e.opt.sInt = 20; }), k = EXT(P), R = X.check(P, k), p = R.pairs[0];
  assert.deepEqual([p.err, R.same, R.ok, p.k, p.g, p.miss, p.gn, p.per], [undefined, false, false, INT(P), 2, 0, null, false]);
  // both beams: deck f'c 4 ksi, b_eff 108 in (the interior girder's), h_c 80 in, β1 0.85, k 0.28, φ 1.0. Interior: 40 strands, A_ps 8.680 in²; at x = 14 ft d_p = 63.85 in
  // c = 8.680(270)/[0.85(4)(0.85)(108) + 0.28(8.680)(270)/63.85] = 2,343.6/322.40 = 7.269 in; a = 6.179 in; f_ps = 270[1 − 0.28(7.269/63.85)] = 261.39 ksi
  // φM_n = 8.680(261.39)(63.85 − 3.089)/12 = 11,488 kip-ft
  assert.equal(p.gp.x, 14); near(p.gp.i, 11488.3, 0.1); const hand = (A, dp) => { const c = A * 270 / (0.85 * 4 * 0.85 * 108 + 0.28 * A * 270 / dp), fps = 270 * (1 - 0.28 * c / dp); return A * fps * (dp - 0.85 * c / 2) / 12; };
  near(p.gp.i, hand(8.68, 63.85), 0.1);
  // exterior beam: 38 strands, A_ps 8.246 in², d_p = 63.316 in: c = 6.915 in, f_ps = 261.74 ksi, φM_n = 8.246(261.74)(63.316 − 2.939)/12 = 10,859 kip-ft; 10,859/11,488 = 0.945
  near(p.gp.e, 10859.5, 0.1); near(p.gp.e, hand(8.246, 63.31579), 0.1); near(p.gp.k, 0.9453, 0.0001);
  // shear at x = 38 ft (V_u 197.58 kip, M_u 102,427 kip-in, the interior girder's), 0.9[V_c + V_s + V_p]: interior 0.9(173.96 + 163.46 + 36.23) = 336.3 kip (s 18 in);
  // exterior 0.9(139.30 + 140.10 + 36.73) = 284.5 kip (s 20 in); 284.5/336.3 = 0.846, the smaller ratio
  assert.equal(p.gv.x, 38); near(p.gv.i, 336.3); near(p.gv.e, 284.5); near(p.gv.k, 0.846, 0.0005); near(p.gv.a.Vu, 197.58, 0.01); assert.equal(p.gv.a.Vu, p.gv.b.Vu); near(p.gv.b.Vc, 139.30, 0.01); near(p.gv.b.Vs, 140.10, 0.01); near(p.gv.b.Vp, 36.73, 0.01);
  near(p.kmin, p.gv.k, 1e-12); assert.equal(X.value(R), '0.846');
  // worked steps: ids, and the last step of each resistance is the value compared
  const st = Array.from(X.steps(p, R)).flatMap(g => Array.from(g.steps)); assert.deepEqual(st.map(s => s.id), ['gp', 'gv'].flatMap(q => ['i', 'e', 'k'].map(s => `xc.${p.k}.${q}.${s}`)));
  near(X.worked(p, 'gp', 'e').at(-1).value / 12, p.gp.e, 1e-6); near(X.worked(p, 'gv', 'i').at(-1).value, p.gv.i, 1e-9); assert.equal(st.at(-1).ref, 'AASHTO LRFD 10th Ed. Art. 2.5.2.7.1');
  const c = X.card(R); assert.match(c, /REVIEW/); assert.match(c, /Art\. 4\.6\.2\.2\.1 repeats it as a resistance/); assert.match(c, new RegExp(`id="st-xc\\.${p.k}\\.gv\\.k"`)); assert.ok(!/per foot of beam width/.test(c));
});

test('XCAP-PS: the shear resistance of vn() is the engine\'s φV_n at every station of every tab design (its own M_u and V_u)', () => {
  let n = 0; for (const [nm, P] of Object.entries(TAB_CASES(() => M.defaultProject()))) { const inp = D.inputs(P), R = eng(inp); assert.ok(!R.error, nm); const near0 = x => R.grid.reduce((b, q) => (Math.abs(q.x - x) < Math.abs(b.x - x) ? q : b), R.grid[0]);
    R.shear.filter(s => !s.isBearing).forEach(s => { near(X.vn(inp, R, s.x, near0(s.x).Mu, s.Vu).phiVn / s.phiVn, 1, 1e-12, `${nm} x ${s.x}`); n++; });
    R.shearDiag.forEach((s, i) => { if (Math.min(s.x, R.L - s.x) < R.ss.lt / 12) return; near(X.vn(inp, R, s.x, R.grid[i].Mu, s.Vu).phiVn / s.phiVn, 1, 1e-12, `${nm} diagram x ${s.x}`); n++; }); }
  assert.ok(n > 500, String(n));
});

test('XCAP-PS: the interior resistances are the interior girder\'s own results; the exterior deck width, loads and the LL-O option do not enter', () => {
  const fe = e => { e.rows[2].n = 6; }, a = bridge(null, fe), k = EXT(a), p = X.check(a, k).pairs[0], beff = P => eng(D.cellInputs(P, k, 1)).cp.beff;
  // a shorter overhang: the exterior deck width of today is narrower, the moment ratio the same (the shear one follows the interior girder's own V_u: its share of the barriers and overlay)
  const b = bridge(P => { P.xs.ohL = P.xs.ohR = 1.5; }, fe), q = X.check(b, k).pairs[0]; assert.ok(beff(b) < beff(a) - 5 && beff(a) < p.A.cp.beff, 'today\'s exterior deck width is narrower'); near(p.gp.k, q.gp.k, 1e-6); near(p.gp.e, q.gp.e, 0.5);
  // the exterior type's own loads and the live load option: nothing changes
  const c = bridge(P => { P.xs.lldf = { skewV: 'all', extMin: true }; }, e => { fe(e); e.loads.wNC = (+e.loads.wNC || 0) + 0.5; e.loads.dfAuto = false; e.loads.dfm = 0.9; e.loads.dfv = 1.1; }), z = X.check(c, k).pairs[0];
  near(p.gp.k, z.gp.k, 1e-12); near(p.gp.e, z.gp.e, 1e-9); near(p.gv.k, z.gv.k, 1e-12); near(p.gv.e, z.gv.e, 1e-9);
  const R = eng(D.cellInputs(a, p.k, p.g)); p.rows.forEach(r => near(r.i, R.flexFull.find(z => Math.abs(z.x - r.x) < 1e-6).phiMn / 12, 1e-9));
  R.shear.filter(s => !s.isBearing).forEach(s => near(p.v.find(z => Math.abs(z.x - s.x) < 1e-6).i, s.phiVn, 1e-9));
  assert.equal(p.B.cp.beff, p.A.cp.beff);
});

test('XCAP-PS: the same beam: met without a calculation, not counted; other inputs of its own do not make another beam; interior types and two-girder bridges: nothing', () => {
  const P = bridge(null, e => { e.loads.wNC = (+e.loads.wNC || 0) + 0.1; }), k = EXT(P), R = X.check(P, k); assert.deepEqual([R.same, R.ok, R.pairs], [true, true, undefined]);
  assert.equal(X.check(P, INT(P)), null); assert.match(X.card(R), /same section, strands, concrete and stirrups as the interior girders/); assert.deepEqual(Array.from(X.list(P)), []);
  const Q = J(P); Q.types = [{ id: 'T1', label: 'All', span: 1, lines: [1, 2, 3, 4, 5], ovr: {} }]; assert.equal(X.check(Q, 0).same, true);
  const T = M.newProject(); T.xs.nb = 2; T.xs.bays = [9]; T.types = B.newTypes(T); T.types.forEach((q, i) => assert.equal(X.check(T, i), null));
  // a stronger exterior beam: OK, counted once as PASS
  const S = bridge(null, e => { e.rows[2].n = 10; }), L = X.list(S); assert.equal(L.length, 1); assert.deepEqual([L[0].ok, L[0].st], [true, 'pass'], L[0].loc);
});

test('XCAP-PS: adjacent boxes, 3 ft beside 4 ft: per foot of beam width; the narrower beam is not counted against', () => {
  const P = bridge(P => { P.base.girder = 'AASHTO BIII-48 (39in)'; P.base.ts = 5; P.base.th = 0; P.base.harp.n = 0; P.base.rows = [row(20, 2)]; P.xs.bays = [3.5, 4, 4, 3.5]; P.xs.ohL = P.xs.ohR = 1.5; P.spans.lengths = [70]; }, e => { e.girder = 'AASHTO BIII-36 (39in)'; e.rows = [row(15, 2)]; });
  const k = EXT(P), R = X.check(P, k), p = R.pairs[0]; assert.deepEqual([p.err, p.per, p.bi, p.be, R.ok], [undefined, true, 47.5, 35.5, true]);
  // by hand at the governing station, all 20 and 15 strands 2 in from the bottom (A_ps 4.340, 3.255 in²), topping 5 in at 4 ksi on the full width: h = 44 in, d_p = 42 in, b = 47.5 and 35.5 in
  const m = (A, b) => { const c = A * 270 / (0.85 * 4 * 0.85 * b + 0.28 * A * 270 / 42), fps = 270 * (1 - 0.28 * c / 42); return A * fps * (42 - 0.85 * c / 2) / 12; };
  near(p.gp.i, m(4.34, 47.5) / (47.5 / 12), 0.2); near(p.gp.e, m(3.255, 35.5) / (35.5 / 12), 0.2); near(p.gp.k, 1.003, 0.0005); assert.ok(m(3.255, 35.5) / m(4.34, 47.5) < 0.76, 'per beam it would be 0.750');
  near(p.v[0].b.Vu / p.v[0].a.Vu, 35.5 / 47.5, 1e-12, 'its strip of the shear'); assert.match(X.card(R), /per foot of beam width/); assert.match(X.line(R), /kip-ft\/ft of beam width$/);
  // one strand fewer: 14 strands against 20 × 35.5/47.5 = 14.9: REVIEW
  const Q = J(P), e = B.effBase(Q, k); e.rows = [row(14, 2)]; Q.types[k].ovr = B.diffOvr(Q.base, e); const q = X.check(Q, k); assert.equal(q.ok, false); assert.ok(q.pairs[0].gp.k > 0.92 && q.pairs[0].gp.k < 0.96, String(q.pairs[0].gp.k));
});

test('XCAP-PS: spans made continuous: the pier section too; one entry per exterior type (span)', () => {
  const P = bridge(Q => { Q.spans.lengths = [120, 120]; Q.spans.continuity = 'composite'; Q.xs.skews = [0, 0, 0]; }, e => { e.mat.fc = 7; }), L = X.list(P); assert.deepEqual(Array.from(L, q => q.label), ['Exterior S1', 'Exterior S2']);
  const p = L[0].R.pairs[0]; assert.ok(p.gn && p.gn.i > 0 && p.gn.k < 1 && p.gn.x === 120, 'girder concrete in compression at the pier'); assert.equal(L[1].R.pairs[0].gn.x, 0);
  // by hand: tension in the pier deck bars A_s f_y, compression in the girder bottom flange with f'c 7 instead of 8.5 ksi (the exterior beam): the engine's pier section of each
  near(p.gn.e, p.B.cont.phiMnN / 12, 1e-9); near(X.worked(p, 'gn', 'e').at(-1).value / 12, p.gn.e, 1e-6);
});

test('XCAP-PS: Summary, check summary column and Report: REVIEW, counted once, never a FAIL, a governing ratio or a rating; the option\'s text', () => {
  const fe = e => { e.rows[2].n = 6; e.opt.sInt = 20; }, P = bridge(null, fe); P.design = { g: 1, s: 1 }; const X0 = W.PSBExtCap;
  const run = () => { const Bd = W.PSBReportData.compute(P, null); return { Bd, S: W.PSBSummaryUI.model(P, Bd.all) }; };
  const a = run(); W.PSBExtCap = null; let b; try { b = run(); } finally { W.PSBExtCap = X0; }
  assert.deepEqual([a.S.nF, a.S.nR, a.S.nP], [b.S.nF, b.S.nR + 1, b.S.nP]); assert.equal(a.S.xcap.length, 1); assert.equal(a.S.xcap[0].st, 'review'); assert.equal(a.S.top.c.r, b.S.top.c.r); assert.ok(!/2\.5\.2\.7\.1/.test(a.S.top.c.n));
  assert.equal(JSON.stringify(a.Bd.R.checks), JSON.stringify(b.Bd.R.checks), 'the engine\'s checks are untouched');
  const T = W.PSBReportBuild.model(a.Bd, {}), secs = T.sections, all = secs.flatMap(s => s.subs || []), items = all.flatMap(s => s.items || []), fx = all.find(s => s.title === X.TITLE); assert.ok(fx, 'the Flexure section has the card');
  const ids = new Set(items.filter(q => q.type === 'steps').flatMap(q => Array.from(q.steps, s => s.id))); ['xc.0.gp.i', 'xc.0.gv.k', 'xc.0.gv.we.phiVn'].forEach(i => assert.ok(ids.has(i), i)); assert.equal([...ids].filter(i => /^xc\./.test(i)).length, items.filter(q => q.type === 'steps').flatMap(q => Array.from(q.steps)).filter(s => /^xc\./.test(s.id)).length, 'each once');
  const cell = c => String(c && typeof c === 'object' ? c.t : c), rows = items.flatMap(q => q.rows || []).map(r => Array.from(r.cells || r, cell)).filter(c => /^Exterior girder/.test(c[0])); assert.equal(rows.length, 2, JSON.stringify(rows));   // the Executive summary and the summary of checks
  rows.forEach(c => { assert.ok(c.includes('REVIEW')); assert.ok(c.some(t => /^0\.846/.test(t))); assert.ok(c.some(t => /xc\.0\.gv\.k|see §/.test(t)), JSON.stringify(c)); });
  assert.match(W.PSBLldfOpt.noteHTML({ xs: P.xs }), /requirement on the exterior girder's load-carrying capacity, checked on the <a [^>]*>Flexure tab<\/a>/);
});

test('XCAP-PS: the time of a redraw: the comparison is kept, the display choices do not calculate again', () => {
  const P = bridge(null, e => { e.rows[2].n = 6; }), k = EXT(P), R = X.check(P, k); P.design = { g: 5, s: 1 }; P.project.name = 'other'; assert.equal(X.check(P, k), R); P.base.mat.fcd = 5; assert.notEqual(X.check(P, k), R);
});
