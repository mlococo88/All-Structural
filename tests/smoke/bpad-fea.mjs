#!/usr/bin/env node
// Base Plate & Anchor Designer: the plate finite element analysis option (BPFEA, 2026-12-22; solver shared/plate-fea.js, checked against
// closed forms and OpenSees in tests/engine/plate-fea.test.mjs).
//   node tests/smoke/bpad-fea.mjs
// Checked here: off by default and invisible; the base case before / after with statics by hand; the thick-plate limit against the tool's
// own rigid solve (W, rectangular and round HSS, custom, eccentric column, biaxial, uplift, grouted, open stand-off); every check at least as high as with the
// option off; a result that is missing, stale, cancelled, failed or impossible never reads as a pass; worker and in-page runs agree; no
// 3D library; Report; saved data; phone width.
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${typeof a === 'number' ? +a.toFixed(4) : a} vs ${typeof b === 'number' ? +b.toFixed(4) : b} (tol ${tol})`);
const FILE = path.join(REPO, 'BasePlateAnchorDesigner.html'), { b, p, errs } = await openPage(FILE);
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar').children.length > 0);
const set = fn => p.evaluate(fn), text = sel => p.evaluate(s => (document.querySelector(s) || { innerText: '' }).innerText, sel);
const done = () => p.waitForFunction(() => { CC = CC || computeAll(); return CC.fea && CC.fea.code === 'done'; }, null, { timeout: 120000 });

// ---- off by default
const off = await set(() => ({ fea: CC.fea, tab: !!document.querySelector('[data-bppop="tabFea"]'), fm: S.forceModel, n: CC.combos.length, keys: Object.keys(CC).join(), saved: /"fea"/.test(localStorage.getItem('bpad_autosave_v1') || '') }));
ok(!off.keys.includes('fea') && !off.tab && off.n === 3 && off.fm.fea === undefined && !off.saved, 'off by default: no tab, no "(FEA)" combinations, nothing in the result object or the saved data');

// ---- the base case: 22 x 22 x 1.5 A36, W12X65, 4 anchors 1 in F1554-36 at +-8.5, hef 12, P = -20 kip, Mx = 1200 kip-in
const base = () => { Object.assign(S.plate, { B: 22, N: 22, t: 1.5, grade: 'a36', shape: 'rect', exc_x: 0, exc_y: 0 }); Object.assign(S.anchor, { edx: 2.5, edy: 2.5, nx: 2, ny: 2, dia: 1, hef: 12, pattern: 'grid' }); Object.assign(S.conc, { Bx: 40, By: 40 }); Object.assign(S.col, { shapeType: 'W', shape: 'W12X65', custom: false }); S.combos = [{ name: 'A', P: -20, Vx: 5, Vy: 0, Mx: 1200, My: 0 }]; S.detailCombo = 0; delete S.forceModel.fea; };
await p.addScriptTag({ content: 'window.__base=' + base.toString() });
const before = await set(() => { __base(); refreshAll(); return { T: CC.combos[0].perAnchor.map(q => q.t), ch: allChecks().map(c => [c.label, c.dcr]), sum: (S.ui.tab = 'tabSummary', buildTabs(), document.getElementById('page_tabSummary').innerText) }; });
near(Math.max(...before.T), 27.68, 0.01, 'option off: rigid-plate anchor tension, kip');
const pend = await set(() => { bpFeaSet('on', true); bpFeaSet('spr', 'app'); refreshAll(); buildTabs(); return { code: CC.fea.code, n: CC.combos.length, row: allChecks().filter(c => c.pend).length, sum: document.getElementById('page_tabSummary').innerText, dash: document.getElementById('bpadDashCnt').className, D: document.getElementById('bpadDash').innerText }; });
ok(pend.code === 'none' && pend.n === 1 && pend.row === 1, 'switched on: no result yet, only the rigid-plate combination');
ok(/has no result for these inputs/.test(pend.sum) && /rigid-plate forces only/.test(pend.sum) && !/All checks pass/.test(pend.sum) && pend.dash === 'fail' && /NOT RUN/.test(pend.D), 'without a result the Summary and the check column say so and do not read as a pass');
await done(); await p.waitForTimeout(100);
const a = await set(() => { const c = CC.combos[1], r = c.fea, P = CC.fea.out; return { names: CC.combos.map(q => q.name), ci: c.ci, baseCi: c.baseCi, T: c.perAnchor.map(q => q.t), xy: c.perAnchor.map(q => [q.x, q.y]), V: c.perAnchor.map(q => q.V), V0: CC.combos[0].perAnchor.map(q => q.V), Tmax: c.Tmax_anchor, Tu: c.Tu_group, nT: c.nT_dist, e: c.eccN, C: r.C, yc: r.yc, xc: r.xc, ep: r.epMax, change: P.check.change, ch: allChecks().map(q => [q.label, q.dcr, q.combo]), gov: governingComboIndex(), gb: bpGovBase(), sum: document.getElementById('page_tabSummary').innerText, worker: !!window.Worker && !(BPFEA.job && BPFEA.job.page), ms: CC.fea.ms }; });
console.log('     ' + JSON.stringify({ T: a.T, C: a.C, yc: a.yc, ep: a.ep, change: a.change, ms: a.ms }));
ok(a.names.join() === 'A,A (FEA)' && a.ci === 1 && a.baseCi === 0 && a.gb === 0, 'the twin "A (FEA)" follows the rigid combinations; the governing index maps back to the load list');
near(a.Tmax, 31.61, 0.1, 'option on: anchor tension, kip (31.61: engine test, OpenSees 31.5 with point anchors)');
ok(a.nT === 2 && Math.abs(a.Tu - a.T[2] - a.T[3]) < 1e-9 && Math.abs(a.T[2] - a.T[3]) < 0.01 && a.e < 0.001, 'tension group from the FEA forces: 2 anchors, their sum, practically no eccentricity (Vx = 5 kip on the column tilts the two by 0.002 kip)');
near(a.T.reduce((s, t) => s + t, 0) - a.C, -20, 0.002, 'by hand: sum T - C = P'); near(a.T.reduce((s, t, i) => s + t * a.xy[i][1], 0) - a.C * a.yc, 1200, 0.02, 'by hand: sum T y - C yC = Mx, kip-in');
ok(JSON.stringify(a.V) === JSON.stringify(a.V0), 'shear per anchor unchanged');
{ const bad = before.ch.filter(([l, d]) => { const q = a.ch.find(x => x[0] === l); return !q || q[1] < d - 1e-9; }); ok(!bad.length, 'every check is at least as high as with the option off' + (bad.length ? ': ' + JSON.stringify(bad) : '')); }
{ const st = a.ch.find(x => x[0] === 'Steel Tension'), s0 = before.ch.find(x => x[0] === 'Steel Tension'); near(st[1], a.Tmax / (0.75 * 0.606 * 58), 1e-3, 'steel tension ratio by hand T/(0.75 Ase futa)'); ok(st[2] === 'A (FEA)' && st[1] > s0[1], `steel tension ${s0[1].toFixed(3)} -> ${st[1].toFixed(3)}, governed by A (FEA)`); }
ok(a.change < 0.05 && a.ep < 0.05 && a.ch.some(x => x[0] === 'Plate FEA: plastic strain') && a.ch.some(x => x[0] === 'Plate FEA: mesh check'), 'strain and mesh checks listed');

// ---- the thick-plate limit: the tool's own rigid solve, for every kind of column and support
const cases = [['W, biaxial', () => { S.combos = [{ name: 'A', P: -20, Vx: 0, Vy: 0, Mx: 800, My: 600 }]; }], ['uplift with moment', () => { S.combos = [{ name: 'A', P: 30, Vx: 0, Vy: 0, Mx: 150, My: 60 }]; }], ['eccentric column', () => { S.col.shape = 'W10X49'; S.plate.exc_x = 3; S.plate.exc_y = -2; S.combos = [{ name: 'A', P: -60, Vx: 6, Vy: 4, Mx: 700, My: -500 }]; }],
  ['rectangular HSS', () => { S.col.shapeType = 'HSS'; S.col.shape = 'HSS12X8'; S.combos = [{ name: 'A', P: -30, Vx: 0, Vy: 0, Mx: -900, My: 200 }]; }], ['round HSS', () => { S.col.shapeType = 'HSS'; S.col.shape = 'HSS10.750 (round)'; S.combos = [{ name: 'A', P: -30, Vx: 0, Vy: 0, Mx: 700, My: 300 }]; }], ['custom, W8 list gap', () => { S.col.shape = 'W8X31'; S.combos = [{ name: 'A', P: -10, Vx: 0, Vy: 0, Mx: 500, My: 0 }]; }],
  ['custom outline, 9 anchors', () => { S.col.custom = true; S.col.d = 10; S.col.b = 9; S.anchor.nx = 3; S.anchor.ny = 3; S.combos = [{ name: 'A', P: -40, Vx: 0, Vy: 0, Mx: 900, My: 300 }]; }], ['grouted stand-off', () => { S.standoff.type = 'grout'; S.combos = [{ name: 'A', P: -30, Vx: 0, Vy: 0, Mx: 900, My: 0 }]; }], ['open stand-off', () => { S.standoff.type = 'clamp'; S.combos = [{ name: 'A', P: -40, Vx: 0, Vy: 0, Mx: 500, My: 300 }]; }]];
for (const [nm, fn] of cases) {
  const r = await p.evaluate(src => { const keep = JSON.stringify(S); try { __base(); S.plate.t = 12; S.forceModel.fea = { on: true, spr: 'app', mesh: 'size', hf: 3 }; (0, eval)('(' + src + ')')(); const J = bpFeaJob(); if (J.err) return { err: J.err };
      J.job.model.plate.E = 29000e3; J.job.model.column.E = 29000e3; J.job.model.plate.Fy = Infinity;   /* a 12 in plate is still not rigid: 1000 E */
      const o = SharedPlateFea.run(J.job), rig = computeAll().combos[0]; return { T: o.results[0].T, R: rig.perAnchor.map(q => q.t), ok: o.ok, open: rig.openSO }; } finally { Object.assign(S, JSON.parse(keep)); delete S.forceModel.fea; } }, fn.toString());
  if (r.err) { ok(false, nm + ': ' + r.err); continue; }
  const m = Math.max(...r.R.map(Math.abs)), d = Math.max(...r.T.map((t, i) => Math.abs(t - r.R[i]))); ok(r.ok && d < 0.004 * m, `thick-plate limit, ${nm}: largest difference ${(100 * d / m).toFixed(2)} % of ${m.toFixed(2)} kip (${r.R.map(t => t.toFixed(1)).join(', ')})`);
}

// ---- Hilti-type springs, the default (HSPR, engineer 2026-12-22). By hand, in SI as published: k = Ec/((1.65 + 0.2) sqrt(A/1 m2)) (1/(h/(0.5 d) + 0.3) + 1)
{ const h = await p.evaluate(async () => { const keep = JSON.stringify(S), out = {}, wait = () => new Promise((res, rej) => { let n = 0; const i = setInterval(() => { if (CC.fea && CC.fea.code === 'done') { clearInterval(i); res(); } else if (++n > 1500) { clearInterval(i); rej(new Error('no result')); } }, 20); }), chk = () => allChecks().filter(c => !c.pend).map(c => [c.label, c.dcr]);
    try { __base(); S.conc.fc = 4; S.conc.H = 36; refreshAll(); out.off = chk(); S.forceModel.fea = { on: true }; S.ui.tab = 'tabFea'; refreshAll(); await wait(); buildTabs(); const K = CC.fea.J.K; Object.assign(out, { spr: K.spr, Ka: K.Ka, Kc: K.Kc, mKa: CC.fea.J.job.model.Ka, mKc: CC.fea.J.job.model.Kc, T: CC.combos[1].perAnchor.map(q => q.t), rig0: CC.combos[0].perAnchor.map(q => q.t), on: chk(), tab: document.getElementById('page_tabFea').innerText, rH: bpFeaRigidH(CC.fea, S.combos[0]) });
      S.forceModel.fea = { on: true, spr: 'app' }; refreshAll(); await wait(); buildTabs(); out.app = { T: CC.combos[1].perAnchor.map(q => q.t), Ka: CC.fea.J.K.Ka, tab: document.getElementById('page_tabFea').innerText, rH: bpFeaRigidH(CC.fea, S.combos[0]) };
      S.forceModel.fea = { on: true, la: 12 }; out.la = bpFeaSpr(false).Ka; out.kept = mergeState(JSON.parse(JSON.stringify(S))).forceModel.fea; S.forceModel.fea = { on: true }; S.standoff.type = 'clamp'; S.standoff.z = 2; const J = bpFeaJob(); out.open = { La: J.K.La, Kc: J.job.model.Kc }; S.standoff.type = 'grout'; S.grout.present = true; S.grout.tg = 1.5; out.gr = { La: bpFeaJob().K.La, Kc: bpFeaJob().job.model.Kc }; S.standoff.type = 'none';
      out.lim = []; for (const c of [{ P: -20, Vx: 0, Vy: 0, Mx: 800, My: 600 }, { P: 30, Vx: 0, Vy: 0, Mx: 150, My: 60 }, { P: -60, Vx: 0, Vy: 0, Mx: 900, My: -500 }]) { S.combos = [{ name: 'A', ...c }]; S.plate.t = 12; S.forceModel.fea = { on: true, mesh: 'size', hf: 3 }; const Q = bpFeaJob(); Q.job.model.plate.E = 29000e3; Q.job.model.column.E = 29000e3; Q.job.model.plate.Fy = Infinity; const T = SharedPlateFea.run(Q.job).results[0].T, r = bpFeaRigidH({ J: Q }, S.combos[0]); out.lim.push(Math.max(...T.map((t, i) => Math.abs(t - r[i]))) / Math.max(...r)); }
      return out; } finally { Object.assign(S, JSON.parse(keep)); delete S.forceModel.fea; S.standoff.type = 'none'; refreshAll(); } });
  const Ec = 57 * Math.sqrt(4000) * 6.894757e6, A = 22 * 22 * 0.0254 ** 2, kSI = Ec / (1.85 * Math.sqrt(A)) * (1 / ((36 * 0.0254) / (0.5 * 22 * 0.0254) + 0.3) + 1), Kc = kSI * 0.0254 / 6.894757e6;
  ok(h.spr === 'hilti' && h.mKa === h.Ka && h.mKc === h.Kc, 'the Hilti type is the default and goes into the model'); near(h.Ka, 29000 * 0.606 / 4.725, 0.5, 'by hand: K_a = E_s A_se/L with the PROFIS default L = 4.725 in, kip/in'); near(h.Kc, Kc, 0.05, 'by hand from the published SI formula: K_c, ksi/in');
  console.log('     T FEA Hilti type ' + h.T.map(t => t.toFixed(2)) + ' | as the rigid-plate method ' + h.app.T.map(t => t.toFixed(2)) + ' | rigid on the Hilti-type springs ' + h.rH.map(t => t.toFixed(2)));
  ok(h.T[2] > h.app.T[2], `stiffer anchors on softer concrete: the peak anchor force ${h.app.T[2].toFixed(2)} -> ${h.T[2].toFixed(2)} kip`); near(h.T.reduce((x, t) => x + t, 0) >= 0 ? h.rig0[2] : NaN, 27.68, 0.01, 'the rigid-plate method keeps its own springs and forces');
  { const bad = h.off.filter(([l, d]) => { const q = h.on.find(x => x[0] === l); return !q || q[1] < d - 1e-9; }); ok(!bad.length, 'no check is lower than with the option off' + (bad.length ? ': ' + JSON.stringify(bad) : '')); }
  ok(h.lim.every(d => d < 0.004), `a 12 in plate on these springs gives the comparison column (largest difference ${(100 * Math.max(...h.lim)).toFixed(2)} %)`);
  ok(/Comparison only: rigid plate on the FEA springs/.test(h.tab) && /Non-Rigid Anchor Plate/.test(h.tab) && !/Comparison only/.test(h.app.tab) && h.app.rH === null && Math.abs(h.app.Ka - 29000 * 0.606 / 12) < 0.5, 'the tab lists the PROFIS comparison column, not with "As the rigid-plate method"');
  near(h.la, h.app.Ka, 1e-6, 'an entered stretch length of h_ef gives the old anchor stiffness'); ok(h.kept.la === 12 && h.kept.spr === undefined, 'the entered length is saved; the type only when changed'); ok(Math.abs(h.open.La - 6.725) < 1e-9 && h.open.Kc === 0 && Math.abs(h.gr.La - 6.225) < 1e-9 && h.gr.Kc > 100, 'a stand-off gap is added to L: 2 in open (no bedding), 1.5 in grouted'); }

// ---- circular plate of a pole base (PR 3): 24 in, HSS10.750 (round), 8 rods on BC 19, double nut
const pole = () => { __base(); Object.assign(S.plate, { shape: 'circle', D: 24, B: 24, N: 24, t: 1.25 }); S.col.shapeType = 'HSS'; S.col.shape = 'HSS10.750 (round)'; Object.assign(S.anchor, { pattern: 'circle', nCircle: 8, BC: 19, theta0: 22.5 }); S.standoff.type = 'clamp'; S.combos = [{ name: 'W', P: -10, Vx: 4, Vy: 0, Mx: 900, My: 300 }]; };
await p.addScriptTag({ content: 'window.__pole=' + pole.toString() });
const pb = await set(async () => { const keep = JSON.stringify(S), go = async t => { __pole(); S.plate.t = t; S.forceModel.fea = { on: true, spr: 'app', tw: 0.349 }; validateInputs(); const bl = VALIDATION.blockers.map(x => x.msg), J = bpFeaJob(); if (J.err) return { err: J.err }; bpFeaRun(J); await new Promise(r => { const i = setInterval(() => { if (!BPFEA.job) { clearInterval(i); r(); } }, 20); }); const c = computeAll(); CC = c; const a = c.combos[0], b = c.combos[1]; return { bl, code: c.fea.code, R: a.perAnchor.map(x => x.t), T: b ? b.perAnchor.map(x => x.t) : null, comp: standoffCompressionCheck(c), lts: b && plateBending(b, c).tReq, lts0: plateBending(a, c).tReq, st: allChecks().filter(x => /Plate FEA/.test(x.label)).map(x => [x.label, x.dcr]) }; };
  try { return { a: await go(2), b: await go(1) }; } finally { Object.assign(S, JSON.parse(keep)); delete S.forceModel.fea; } });
ok(!pb.a.err && !pb.a.bl.length && pb.a.code === 'done', 'a circular plate is analysed' + (pb.a.err || pb.a.bl.join() || ''));
// by hand: sum y^2 = 8 x 9.5^2/2 = 361; rod 1 at 22.5 deg: x = 8.777, y = 3.635: T = -10/8 + 900 x 3.635/361 - 300 x 8.777/361 = 0.519 kip
near(pb.a.R[0], 0.519, 0.002, 'bolt group by hand, rod 1'); ok(pb.a.T.every((t, i) => Math.abs(t - pb.a.R[i]) < 0.05), `concentric round pole, 2 in plate, elastic: the FEA gives the bolt-group rod forces (largest difference ${Math.max(...pb.a.T.map((t, i) => Math.abs(t - pb.a.R[i]))).toFixed(3)} kip)`);
ok(pb.b.T && Math.max(...pb.b.T.map((t, i) => Math.abs(t - pb.b.R[i]))) > 0.05 && Math.abs(pb.b.T.reduce((x, y) => x + y, 0) + 10) < 0.001 && pb.b.lts > 0 && pb.b.st[0][1] > pb.a.st[0][1], `a 1 in plate yields: the rods share differently (T max ${Math.max(...pb.b.R).toFixed(2)} -> ${pb.b.T && Math.max(...pb.b.T).toFixed(2)} kip), sum T = P, more strain`);

// ---- stale, cancelled, impossible, collapsed
const live = fn => p.evaluate(src => { __base(); S.forceModel.fea = { on: true }; S.ui.tab = 'tabSummary'; (0, eval)('(' + src + ')')(); refreshAll(); buildTabs(); return { code: CC.fea.code, msg: CC.fea.msg, sum: document.getElementById('page_tabSummary').innerText, twins: CC.combos.filter(c => c.fea).length }; }, fn.toString());
let q = await live(() => { S.plate.t = 1.625; });
ok(q.code === 'stale' && q.twins === 0 && /rigid-plate forces only/.test(q.sum) && !/All checks pass/.test(q.sum), 'a changed input: the old result is not used, and the Summary says so');
await done(); ok(true, 'and the analysis runs again by itself');
q = await live(() => { S.plate.t = 1.75; }); await p.waitForFunction(() => BPFEA.job); await set(() => { bpFeaCancel(); }); await p.waitForTimeout(1200);
q = await set(() => ({ code: CC.fea.code, job: BPFEA.job, sum: document.getElementById('page_tabSummary').innerText })); ok(q.code === 'cancel' && !q.job && /cancelled/.test(q.sum) && !/All checks pass/.test(q.sum), 'cancelled: stays stopped and flagged');
await p.click('#page_tabSummary .bpFeaGo'); await done(); ok(true, 'Run the analysis starts it again');
q = await live(() => { S.plate.exc_x = 8; }); await p.waitForTimeout(300); ok(q.code === 'na' && /beyond the plate/.test(q.sum) && !/All checks pass/.test(q.sum), 'a column that hangs over the plate: flagged, not analysed');
await live(() => { S.plate.t = 0.5; }); await done(); q = await set(() => ({ twins: CC.combos.filter(c => c.fea).length, row: allChecks().find(c => /plastic strain/.test(c.label)), fea: (S.ui.tab = 'tabFea', buildTabs(), document.getElementById('page_tabFea').innerText) }));
ok(q.twins === 0 && q.row.dcr === Infinity && /no result/.test(q.fea) && /rigid-plate forces only/.test(q.fea), 'a 1/2 in plate that collapses: no FEA forces are used and the strain check fails');

// ---- the same run in the page (no worker), stepwise
const inPage = await set(async () => { __base(); S.combos.push({ name: 'B', P: 10, Vx: 0, Vy: 0, Mx: 300, My: 200 }); S.forceModel.fea = { on: true }; const J = bpFeaJob(); bpFeaRun(J); await new Promise(r => { const t = setInterval(() => { if (!BPFEA.job) { clearInterval(t); r(); } }, 20); }); const w = BPFEA.cache.get(J.key).out; BPFEA.cache.delete(J.key);
  const W = window.Worker; let seen = 0; window.Worker = function () { throw new Error('blocked'); }; try { bpFeaRun(J); await new Promise(r => { const t = setInterval(() => { if (!BPFEA.job) { clearInterval(t); r(); } else if (BPFEA.job.page) seen++; }, 20); }); } finally { window.Worker = W; } const g = BPFEA.cache.get(J.key).out; return { seen, same: JSON.stringify(w.results.map(x => x.T)) === JSON.stringify(g.results.map(x => x.T)) }; });
ok(inPage.same && inPage.seen > 0, 'a browser without workers: the same forces, run step by step in the page');

// ---- the tab, the Report, no 3D library
await set(() => { S.ui.tab = 'tabFea'; refreshAll(); buildTabs(); }); await done(); await p.waitForSelector('.bpFea3D canvas', { timeout: 10000 });
const t = await text('#page_tabFea'); ok(['ANCHOR TENSION', 'MODEL AND MESH', 'PLATE STRESS', 'EQUILIBRIUM', 'CONTOUR PLOTS', '3D VIEW', 'ASSUMPTIONS'].every(x => t.toUpperCase().includes(x)) && /plate elements/.test(t) && /Mesh check/.test(t), 'the Plate FEA tab has its sections, the mesh counts and the mesh check');
for (const [sel, v] of [['q', 'w'], ['q', 'p'], ['q', 'ep'], ['face', 'bot']]) await p.selectOption(`#fe3D select[data-fe3="${sel}"]`, v); await p.uncheck('#fe3D input[data-fe3="mesh"]'); ok(await p.$('.bpFea3D canvas') !== null, 'the 3D view switches quantity, face and mesh lines');
const rep = await set(() => { const M = bprModel(), s = M.sections.find(x => /Plate FEA/.test(x.title)); return { subs: s.subs.map(x => x.title), figs: s.subs.flatMap(x => x.items).filter(i => i.type === 'figure').length, secs: M.sections.map(x => x.title), refs: JSON.stringify(M.sections[M.sections.length - 1]).includes('Annex C') }; });
ok(rep.subs.some(x => /Anchor Tension/.test(x)) && rep.subs.some(x => /Model and Mesh/.test(x)) && rep.subs.some(x => /Assumptions/.test(x)) && rep.figs >= 3 && !rep.subs.some(x => /3D/.test(x)) && rep.secs.some(x => /Combination: A \(FEA\)/.test(x)) && rep.refs, 'the Report has the Plate FEA chapter (tables, equations, contour figures) and the (FEA) combinations worked');
const pendRep = await set(() => { S.plate.t = 1.8125; CC = computeAll(); clearTimeout(BPFEA.timer); const s = bprModel().sections.find(x => /Plate FEA/.test(x.title)), u = JSON.stringify(bprModel().sections.find(x => /Summary/.test(x.title))); return [JSON.stringify(s).includes('rigid-plate forces only'), u.includes('NOT a complete pass') || u.includes('has no result for these inputs')]; }); ok(pendRep[0] && pendRep[1], 'a Report made without a result says so in the Summary and the Plate FEA chapter');
await set(() => { __base(); S.forceModel.fea = { on: true }; S.ui.tab = 'tabFea'; refreshAll(); buildTabs(); }); await done();
const no3 = await set(() => { const T = window.THREE; window.THREE = undefined; try { buildOutput(); } finally { window.THREE = T; } const e = document.getElementById('page_tabFea'); return { w: /3D library is not loaded/.test(e.innerText), tb: e.querySelectorAll('#feForces table').length, sv: e.querySelectorAll('#fePlots svg').length }; }); ok(no3.w && no3.tb >= 2 && no3.sv >= 3, 'without the 3D library: a message, and the tables and contour plots');
ok(await set(() => { const s = worstDCRNow().dcr, f = bpFeaOn(); buildOutput(); return f && s > 1; }), 'the design still reads with its governing ratio');

// ---- colours: the 20 bands of the PROFIS plots (HCOL, engineer 2026-12-22)
const area = 'P => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a) / 2; }';
const colours = () => p.evaluate(ar => { const A = (0, eval)('(' + ar + ')'), c0 = CC.combos.filter(c => c.fea)[0], F = c0.fea.fields, out = { plots: {}, bad: [] }, plate = S.plate.shape === 'circle' ? F.el.reduce((t, e) => t + A(e.map(n => [F.x[n], F.y[n]])), 0) : S.plate.B * S.plate.N, Kc = CC.fea.J.job.model.Kc;
  for (const q of ['w', 'vm', 'p', 'ep']) { const v = bpFeaVals(F, q, 'max'), top = bpFeaTop(q, v), n = bpFeaCm(q).length, B = bpFeaBands(F, q, v, top, i => [F.x[i], F.y[i]]); if (q === 'p' && !Kc) continue;
    out.plots[q] = { top, max: Math.max(...v.map(Math.abs)), bands: B.length, used: B.filter(x => x.length).length, cover: B.flat().reduce((t, P) => t + A(P), 0) / plate, topUsed: B[n - 1].length > 0 };
    /* every node lies in the band of its own value */
    F.x.forEach((x, i) => { if (i % 7) return; const val = q === 'p' ? F.p[i] : v[i], k = Math.min(B.length - 1, val >= top && q === 'ep' ? n : Math.min(n - 1, Math.floor(q === 'w' ? (val + top) / (2 * top) * n : val / top * n))), has = m => B[m] && B[m].some(P => P.some(a => Math.hypot(a[0] - x, a[1] - F.y[i]) < 1e-6)); if (!has(k) && !has(k - 1) && !has(k + 1)) out.bad.push([q, i, val, k]); }); }
  out.svg = {}; document.querySelectorAll('#fePlots svg').forEach(s => { const t = s.textContent, k = /BEARING/.test(t) ? 'p' : /DEFORMATION/.test(t) ? 'w' : /VON MISES/.test(t) ? 'vm' : 'ep'; out.svg[k] = { t, bands: [...s.querySelectorAll('path[data-band]')].map(e => [+e.dataset.band, e.getAttribute('fill')]), line: s.querySelectorAll('[data-fea="contact"]').length }; });
  out.cm = BPFEA_CM.map(c => 'rgb(' + c.join(',') + ')'); out.cw = BPFEA_CMW.map(c => 'rgb(' + c.join(',') + ')'); out.up = Math.max(...F.w); out.dn = Math.min(...F.w); return out; }, area);
let cl = await colours(); { const P = cl.plots, one = x => Math.abs(x - 1) < 1e-6;
  ok(['w', 'vm', 'p', 'ep'].every(q => one(P[q].cover)), 'the colour bands cover the plate exactly once in every plot (area of all bands ÷ plate area = ' + ['w', 'vm', 'p', 'ep'].map(q => P[q].cover.toFixed(6)).join(', ') + ')');
  ok(!cl.bad.length, 'every node lies in the band of its own value' + (cl.bad.length ? ': ' + JSON.stringify(cl.bad.slice(0, 4)) : ''));
  ok(cl.cm.length === 20 && P.p.bands === 20 && P.p.top === P.p.max && P.vm.topUsed && P.p.topUsed, '20 equal bands from 0 to the largest value, the top one used'); { const rgb = c => c.match(/\d+/g).map(Number), sg = x => (x > 0 ? '+' : '\u2212') + Math.abs(x).toFixed(4); ok(cl.cw.length === 21 && cl.cw.slice(0, 10).every(c => rgb(c)[2] > rgb(c)[0]) && cl.cw.slice(11).every(c => rgb(c)[0] > rgb(c)[2]) && cl.up > 0 && cl.dn < 0 && cl.svg.w.t.includes(sg(cl.up) + ' up') && cl.svg.w.t.includes(sg(cl.dn) + ' down') && cl.svg.w.bands.some(b => b[0] < 10) && cl.svg.w.bands.some(b => b[0] > 10), `deformation with its sign (engineer 2026-12-22): blue bands down, yellow to red up, gray at zero; the scale reads ${sg(cl.dn)} to ${sg(cl.up)} in`); }
  ok(P.ep.top === 5 && P.ep.bands === 21, 'plastic strain: fixed 0 to 5 %, one more band above');
  ok(['w', 'vm', 'p'].every(q => cl.svg[q] && cl.svg[q].bands.length > 5 && cl.svg[q].bands.every(([k, c]) => c === (q === 'w' ? cl.cw : cl.cm)[k]) && cl.svg[q].line === 1), 'the drawn plots use those colours, with the edge of contact'); }
await set(() => { __base(); S.standoff.type = 'clamp'; S.standoff.z = 2; S.combos = [{ name: 'A', P: -30, Vx: 0, Vy: 0, Mx: 900, My: 0 }]; S.forceModel.fea = { on: true }; S.ui.tab = 'tabFea'; refreshAll(); buildTabs(); }); await done(); await set(() => { refreshAll(); buildTabs(); });
{ const o = await p.evaluate(() => ({ open: CC.fea.J.open, n: document.querySelectorAll('#fePlots svg').length, l: document.querySelectorAll('#fePlots [data-fea]').length, t: document.getElementById('fePlots').innerText + [...document.querySelectorAll('#fePlots svg')].map(s => s.textContent).join() })); ok(o.open && o.n >= 2 && o.l === 0 && !/ifted off|edge of contact/.test(o.t), 'open stand-off: no concrete under the plate, so no edge of contact and no "lifted off"'); }
await set(() => { __pole(); S.plate.t = 1; S.forceModel.fea = { on: true, tw: 0.349 }; S.ui.tab = 'tabFea'; refreshAll(); buildTabs(); }); await done(); await set(() => { refreshAll(); buildTabs(); }); cl = await colours();
ok(Math.abs(cl.plots.w.cover - 1) < 1e-6 && Math.abs(cl.plots.vm.cover - 1) < 1e-6 && !cl.bad.length, 'circular plate: the bands cover it once, every node in its band');
if (process.env.SHOT) { await p.waitForTimeout(500); await (await p.$('#fePlots')).screenshot({ path: process.env.SHOT }); }
await set(() => { S.standoff.type = 'none'; __base(); S.forceModel.fea = { on: true }; S.ui.tab = 'tabFea'; refreshAll(); buildTabs(); }); await done();

// ---- saved data
const sv = await set(() => { autosave(); const j = JSON.parse(localStorage.getItem('bpad_autosave_v1')), back = mergeState(JSON.parse(JSON.stringify(j))), old = JSON.parse(JSON.stringify(j)); delete old.forceModel.fea; const o = mergeState(old); return { f: j.forceModel.fea, b: back.forceModel.fea, o: o.forceModel.fea, big: JSON.stringify(j).length }; });
ok(JSON.stringify(sv.f) === '{"on":true}' && JSON.stringify(sv.b) === '{"on":true}' && sv.o === undefined && sv.big < 20000, 'saved: the option only (no results); a save without it opens with the analysis off');

// ---- anchor groups and compared designs: each analysed on its own, none silently rigid
await set(() => { __base(); S.forceModel.fea = { on: true }; S.groups = [{ id: 'g1', label: 'Post 1', data: bpGroupSnap() }]; S.groupActive = 0; S.plate.t = 1.375; S.groups.push({ id: 'g2', label: 'Post 2', data: bpGroupSnap() }); S.plate.t = 1.5; S.ui.tab = 'tabSummary'; });
const g0 = await set(() => { BPFEA.cache.clear(); clearTimeout(BPFEA.timer); const r = bpGroupResultFor(1); S.bxSrc = { anchorGroup: { groups: [{ id: 'g1', label: 'Post 1' }] } }; const pl = window.bxAg.resultPayload(); delete S.bxSrc; return { dcr: r.gov.dcr, pend: r.pend, sent: pl.results.map(x => [!!x.error, x.governing]) }; });
ok(g0.dcr === Infinity && /no result for this group/.test(g0.pend) && g0.sent.every(x => x[0] && x[1] === undefined), 'a group without its result: not a pass, and no ratio is sent to Light Pole and Sign Post');
await set(() => { refreshAll(); buildTabs(); }); await p.waitForFunction(() => { const a = bpGroupResultFor(0), b = bpGroupResultFor(1); return isFinite(a.gov.dcr) && isFinite(b.gov.dcr); }, null, { timeout: 60000 }); await p.waitForTimeout(200);
const g1 = await set(() => ({ d: [0, 1].map(i => bpGroupResultFor(i).gov), run: !!BPFEA.job })); ok(g1.d[1].dcr > g1.d[0].dcr && /\(FEA\)/.test(g1.d[1].combo) && !g1.run, `both groups analysed by themselves (${g1.d.map(x => x.dcr.toFixed(2)).join(', ')}, thinner plate higher)`);
await set(() => { delete S.groups; delete S.groupActive; refreshAll(); });

const cmp = await set(() => { __base(); const off = JSON.parse(JSON.stringify(S)), on = JSON.parse(JSON.stringify(S)); on.forceModel.fea = { on: true }; const a = checksForState(on).some(c => /Plate FEA/.test(c.label)), l1 = S.forceModel.fea; S.forceModel.fea = { on: true }; const b = checksForState(off).some(c => /Plate FEA/.test(c.label)), l2 = JSON.stringify(S.forceModel.fea); return { a, l1, b, l2 }; });
ok(cmp.a && cmp.l1 === undefined && !cmp.b && cmp.l2 === '{"on":true}', 'Compare: each design with its own option, the live one untouched');

// ---- phone width
await p.setViewportSize({ width: 390, height: 844 }); await set(() => { S.ui.tab = 'tabFea'; buildTabs(); }); await p.waitForTimeout(500);
const ph = await set(() => { const e = document.getElementById('page_tabFea'), r = e.getBoundingClientRect(), cv = document.querySelector('.bpFea3D canvas'); return { body: document.documentElement.scrollWidth, cv: cv ? cv.getBoundingClientRect().right : 0, w: window.innerWidth }; }); ok(ph.body <= ph.w + 1 && ph.cv <= ph.w, `phone width: no sideways page scroll (${ph.body} of ${ph.w} px), the 3D view fits (${Math.round(ph.cv)})`);
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 4).join(' | ') : ''));
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0);
