#!/usr/bin/env node
// Steel Beam Design - AISC 15th: the calculation fixes of the 2026-12-24 review (fixlog, same date; engineer's go-ahead 2026-12-24).
// Every expected value is worked here from the provision, not read from the tool. Headless, offline.
//   node tests/smoke/steel-beam-review-2026-12.mjs [--file <tool html>]
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = path.resolve(REPO, arg('file', 'Steel Beam Design - AISC 15th.html'));
let n = 0, bad = 0;
const t = async (name, f) => { try { await f(); n++; console.log('  ok  ', name); } catch (e) { bad++; console.log('  FAIL', name + '\n        ' + String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const near = (a, b, rel, m) => assert.ok(a != null && Math.abs(a - b) <= rel * Math.max(1e-9, Math.abs(b)), `${m}: ${a} vs ${b}`);

const { b, p, errs } = await openPage(FILE);
await p.waitForFunction(() => typeof AN !== 'undefined' && AN && AN.design);
await p.waitForTimeout(700);
await p.evaluate(() => {
  window.T = {
    ld: (id, lc, mag, o) => Object.assign({ id, nm: id, type: 'uniform', lc, allSpans: true, mag, off: false }, o),
    pt: (id, lc, mag, pos, si) => ({ id, nm: id, type: 'point', lc, si: si || 0, pos, mag, off: false }),
    beam(L, label, loads) { S.geom = { spans: L.map(x => ({ L: x })), nodes: L.concat([0]).map(() => ({ t: 'pin' })) }; S.section = { family: 'W', label, grade: 'A992', builtUp: false, ovr: {} };
      S.trib.on = false; S.trib.sw = false; S.loads = loads; },
    comp(o, k) { S.composite.on = true; Object.assign(S.composite, { sLeft: 10, sRight: 10 }, o || {}); S.composite.constr = Object.assign({}, S.composite.constr, k || {}); },
    row: o => Object.assign({ id: 'm1', name: 'LC-1', Mux: 0, Vux: 0, Pu: 0, Muy: 0, Vuy: 0, Tu: 0 }, o),
    member(rows) { S.mode = 'member'; S.member.L = 20; S.member.Lb = 20; S.member.rows = rows; },
    tor: o => { S.design.tor = Object.assign({}, S.design.tor, { on: true }, o); },
    checks() { const o = {}; ((AN.design || {}).checks || []).forEach(c => { o[c.label] = { d: c.dcr === Infinity ? 'inf' : c.dcr, na: !!c.na, rv: !!c.review, det: c.detail || '', dem: c.dem, cap: c.cap }; }); return o; },
  };
});
// run(fn, arg): fresh default state, fn edits S, rebuild, returns fn2's value
const run = (setup, read, a) => p.evaluate(([su, rd, a]) => { S = defaultState(); (0, eval)('(' + su + ')')(a); fullRebuild(); if (AN.designError) throw new Error(AN.designError); return (0, eval)('(' + rd + ')')(a); }, [String(setup), String(read), a]);
const chk = () => T.checks();
const rv = (c, re) => Object.keys(c).filter(k => c[k].rv && re.test(k))[0];

const E = 29000;
// W18X35: A 10.3, d 17.7, bf 6, tf .425, tw .3, Ix 510, Zx 66.5, wt 35. Slab of the default composite inputs: 4.5 in on 3 in ribs half full -> 6 in at 145 pcf, deck 2 psf

await t('1. composite: REVIEW when the Dead loads leave the slab out; option adds 0.745 klf (M_u 172 -> 351 kip-ft); the tick clears it and it returns when a number changes', async () => {
  const w = 10 * 0.5 * 0.145 + 10 * 0.002;                                                     // 0.745 klf
  let r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.150), T.ld('l', 'LL', 0.400)]); S.trib.sw = true; T.comp(); }, () => ({ c: T.checks(), q: AN.constr.wSlab + AN.constr.wDeck, M: Math.max(...AN.design.perCombo.map(c => c.flexGov.Mu)) }));
  const M0 = (1.2 * 0.185 + 1.6 * 0.4) * 1600 / 8;
  near(r.M, M0, 1e-6, 'M_u without the slab'); near(r.q, w, 0.03, 'slab + deck'); assert.ok(rv(r.c, /Slab weight/), 'no REVIEW line');
  const q = r.q;
  r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.150), T.ld('l', 'LL', 0.400)]); S.trib.sw = true; T.comp({}, { slabDL: true }); }, () => ({ c: T.checks(), M: Math.max(...AN.design.perCombo.map(c => c.flexGov.Mu)) }));
  near(r.M, M0 + 1.2 * q * 200, 1e-6, 'M_u with the slab'); assert.ok(!rv(r.c, /Slab weight/), 'REVIEW stays');
  r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.150)]); T.comp(); }, () => { const f = () => T.checks()['Slab weight in the Dead loads'].rv, o = [f()]; const c = AN.design.checks.find(x => x.review && x.key === 'slabDL');
    S.design.rv = { slabDL: c.detail }; fullRebuild(); o.push(f()); S = mergeState(defaultState(), JSON.parse(JSON.stringify(S))); fullRebuild(); o.push(f()); S.loads[0].mag = 0.2; fullRebuild(); o.push(f()); return o; });
  assert.deepEqual(r, [true, false, false, true]);
});
await t('2. shored: total = dead on I_LB + superimposed + live (before: without the first term)', async () => {
  const r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.150)]); T.comp({}, { shored: true, LL: 40, superDL: 15 }); }, () => AN.constr);
  const d = w => 5 * w / 12 * 480 ** 4 / (384 * E * r.ILB);
  near(r.dTot, d(r.wSlab + r.wDeck + 0.035) + d(0.150) + d(0.400), 2e-3, 'total');
});
await t('3. composite without beam spacing: a failing line, not b_eff = L/8 and tributary width 0', async () => {
  const r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.150)]); T.comp({ sLeft: null, sRight: null }); }, () => ({ c: T.checks(), b: AN.comp.blocked || '' }));
  assert.match(r.b, /spacing/); assert.equal(r.c['Composite section'].d, 'inf');
});
await t('4. L_cy, L_cz default to the span: W18X50, 30 ft, L_b 5 ft: phiPn 534.9 -> 69.8 kip (E3, Fe on ry = 1.65)', async () => {
  const r = await run(() => { T.beam([30], 'W18X50', [T.ld('d', 'DL', 0.2)]); S.bracing = { topCont: false, LbTop: 5, LbBot: 5 }; S.design.man.c216 = { Pu: 30 }; }, () => ({ Pn: AN.design.comp.phiPn, p: AN.sect }));
  const Fe = Math.PI ** 2 * E / (360 / r.p.ry) ** 2; near(r.Pn, 0.9 * 0.877 * Fe * r.p.A, 2e-3, 'phiPn'); near(r.Pn, 69.8, 2e-3, 'phiPn');
});
await t('5. compression with a free end and K = 1.0 left as is: REVIEW; gone with K = 2.1', async () => {
  const su = k => { T.beam([15], 'W8X31', [T.ld('d', 'DL', 0.05)]); S.geom.nodes = [{ t: 'fixed' }, { t: 'free' }]; S.design.man.c216 = { Pu: 150 }; if (k) { S.design.Kx = k; S.design.Ky = k; } };
  assert.ok(rv(await run(su, chk, null), /free end/)); assert.ok(!rv(await run(su, chk, 2.1), /free end/));
});
await t('6. T_u on an open section without a torsion case, or beside one: REVIEW', async () => {
  assert.ok((await run(() => { S.design.man.c216 = { Tu: 1.667 }; }, chk)).Torsion.rv);
  assert.ok(rv(await run(() => { T.beam([20], 'W12X40', [T.ld('d', 'DL', 0.2)]); S.design.man.c216 = { Tu: 1.667 }; T.tor({ caseId: 'conc_pp', T: 1 }); }, chk), /of the combinations/));
});
await t('7. torsion, one end fixed: the beam and its mirror image give the same stresses (W12X40, 20 ft)', async () => {
  const su = m => { T.beam([20], 'W12X40', [T.ld('d', 'DL', 0.2)]); S.geom.nodes = m ? [{ t: 'pin' }, { t: 'fixed' }] : [{ t: 'fixed' }, { t: 'pin' }]; T.tor({ caseId: 'conc_pf', T: 1, pos: m ? 14 : 6 }); };
  const rd = () => { const t = AN.design.torOpen; return { s: Math.abs(t.sigWmax), z: t.sigWat, th: t.thMax, d: T.checks()['Torsion (open section)'].d }; };
  const a = await run(su, rd, false), c = await run(su, rd, true);
  near(c.s, a.s, 1e-9, 'sigma_w'); near(c.th, a.th, 1e-9, 'theta'); near(c.d, a.d, 1e-6, 'D/C'); near(a.z + c.z, 240, 1e-9, 'mirrored station');
});
await t('8. member mode: a negative service load or concentrated force is checked by its size', async () => {
  const su = s => { T.member([T.row({ Mux: 50 })]); S.section = { family: 'W', label: 'W16X26', grade: 'A992', builtUp: false, ovr: {} }; S.member.defl = Object.assign({}, S.member.defl, { on: true, w: s * 2 }); Object.assign(S.member.j10, { lb: 1, R: s * 90, loc: 'end' }); };
  const a = await run(su, chk, 1), c = await run(su, chk, -1);
  near(c.Deflection.d, a.Deflection.d, 1e-9, 'deflection'); near(c['Web local yielding'].d, a['Web local yielding'].d, 1e-9, 'WLY'); near(c['Web local crippling'].d, a['Web local crippling'].d, 1e-9, 'WLC');
  const p0 = await p.evaluate(() => AN.sect); near(c['Flange local bending'].d, 90 / (0.9 * 6.25 * 50 * p0.tf ** 2 * 0.5), 1e-3, 'FLB (J10-1), end');
});
await t('9. J10 with one bearing length only: REVIEW names the point load without one', async () => {
  const c = await run(() => { T.beam([20], 'W16X26', [T.pt('P1', 'LL', 25, 10)]); S.design.lbSup = 4; }, chk);
  assert.match(c['Bearing length missing'].det, /P1/);
  assert.ok(!(await run(() => { T.beam([20], 'W16X26', [T.pt('P1', 'LL', 25, 10)]); S.design.lbSup = 4; S.design.lbPt = 4; }, chk))['Bearing length missing']);
});
await t('10. pattern live load, three 30 ft spans: M+ = 0.08 w_D L^2 + 0.101 w_L L^2 with spans 1, 3; support moment -(0.1 w_D + 0.117 w_L) L^2 with spans 1, 2', async () => {
  const r = await run(() => { T.beam([30, 30, 30], 'W18X35', [T.ld('d', 'DL', 0.3), T.ld('l', 'LL', 0.5)]); S.bracing = { topCont: true, LbTop: null, LbBot: 1 }; }, () => ({ P: AN.pattern && AN.pattern.list.map(q => ({ l: q.label, d: q.c.dcr, dem: q.c.dem, cap: q.c.cap, b: q.base.dcr, set: q.set })), c: T.checks(), n: S.loads.length, cap: AN.design.capTop.phiMn / 12 }));
  const fl = r.P.find(q => q.l === 'Flexure M\u2093');
  near(fl.dem, (0.1 * 1.2 * 0.3 + (7 / 60) * 1.6 * 0.5) * 900, 2e-3, 'support moment'); assert.deepEqual(fl.set, [0, 1]);
  assert.deepEqual(r.P.find(q => q.l === 'Deflection').set, [0, 2]); assert.equal(r.n, 2, 'the loads are put back'); near(r.c['Pattern live load'].d, Math.max(...r.P.map(q => q.d)), 1e-9, 'governing');
});
await t('11. snow: the snow deflection rows run when the beam carries snow; an unticked row stays off; REVIEW for a case in no row', async () => {
  const r = await run(() => { T.beam([25], 'W14X22', [T.ld('d', 'DL', 0.4), T.ld('s', 'SL', 1)]); }, () => ({ d: Math.max(...AN.svc.flatMap(s => s.perSpan.map(q => q.ratio || 0))), I: AN.sect.Ix, rv: Object.keys(T.checks()) }));
  const del = w => 5 * w / 12 * 300 ** 4 / (384 * E * r.I);
  near(r.d, Math.max(del(1.4) / (300 / 240), del(1) / (300 / 360)), 1e-3, 'deflection D/C');
  const off = await run(() => { T.beam([25], 'W14X22', [T.ld('d', 'DL', 0.4), T.ld('s', 'SL', 1)]); S.svc.forEach(c => { if (c.f.SL) { c.on = false; c.set = true; } }); }, () => ({ k: AN.svc.length, c: T.checks() }));
  assert.ok(rv(off.c, /Deflection under SL/)); assert.ok(off.k < 5);
});
await t('12. composite and M_ux < 0 (batch row, member mode): bare steel strength (I3.2b)', async () => {
  const f = m => p.evaluate(m => { S = defaultState(); S.mode = 'batch'; S.batch.rows = [{ desc: 't', size: 'W18X35', Lx: 30, Lbx: 30, Cb: 1, Mux: m, Vux: 10, cSlab: 4.5, cHr: 3, cSp: 10 }]; const r = runBatch()[0]; return { phi: r.phiMnx, st: r.phiMnSteel, c: r.phiMnComp, d: r.dcrMx }; }, m);
  const a = await f(45), c = await f(-45); near(a.phi, a.c, 1e-9, 'M > 0 composite'); near(c.phi, c.st, 1e-9, 'M < 0 steel'); near(c.d, 45 / c.st, 1e-9, 'D/C'); assert.ok(c.d > a.d * 3);
  const g = await run(() => { T.member([T.row({ Mux: -150 })]); T.comp(); }, () => [AN.design.perCombo[0].flexGov.phiMn, AN.design.capTop.phiMn / 12]); near(g[0], g[1], 1e-9, 'member mode');
});
await t('13. I8.2c: C_P = C x_P/x_max and M_u(x_P)/phiMn(C_P)', async () => {
  const r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.8), T.pt('P', 'LL', 20, 8), T.pt('Q', 'LL', 20, 32), T.ld('l', 'LL', 0.2)]); T.comp({ mode: 'pct', pct: 50 }); }, () => { const q = AN.compPt, c = T.checks()['Studs at concentrated loads'];
    return { q: { CP: q.CP, phi: q.phi, M: q.M }, C: AN.comp.C, d: c.d, A: AN.sect.A, chk: compositeMn(AN.sect, Object.assign({}, compEffCfg(), { mode: 'pct', pct: 20 })).phiMn / 12 }; });
  near(r.C, 0.5 * 50 * r.A, 1e-6, 'C'); near(r.q.CP, r.C * 8 / 20, 1e-3, 'C_P');
  const w = 1.2 * 0.8 + 1.6 * 0.2, P = 32, M = (w * 20 + P) * 8 - w * 64 / 2; near(r.q.M, M, 1e-6, 'M_u at the load'); near(r.q.phi, r.chk, 1e-6, 'phiMn at 20 %'); near(r.d, M / r.chk, 1e-6, 'D/C');
});
await t('14. J10.5: R_n = 24 tw^3 sqrt(E Fy)/h where a point load stands over a support; half of it at the member end', async () => {
  const rd = () => { const c = AN.design.perCombo.flatMap(c => c.wcb || []).reduce((m, q) => !m || q.dcr > m.dcr ? q : m, null); return { c: T.checks()['Web compression buckling'], q: c, p: AN.sect }; };
  const r = await run(() => { T.beam([20, 20], 'W21X44', [T.ld('d', 'DL', 0.5), T.pt('P', 'LL', 40, 20)]); }, rd);
  const h = r.p.htw * r.p.tw, Rn = 24 * r.p.tw ** 3 * Math.sqrt(E * 50) / h; near(r.q.w.Rn, Rn, 5e-3, 'R_n'); near(r.c.d, 64 / (0.9 * r.q.w.Rn), 1e-6, 'D/C');
  const e = await run(() => { T.beam([20, 20], 'W21X44', [T.pt('P', 'LL', 40, 0)]); }, rd); near(e.q.w.Rn, r.q.w.Rn / 2, 1e-9, 'end');
});
await t('15. continuous composite: I_t = 0.6 I_LB + 0.4 I_x (C-I3-5); b_eff of the 20 ft span 5 ft, not 10 ft', async () => {
  const r = await run(() => { T.beam([40, 20], 'W18X35', [T.ld('d', 'DL', 0.4), T.ld('l', 'LL', 0.6)]); T.comp(); S.composite.postLoads = { l: true }; }, () => ({ d: AN.compDefl, ILB: AN.comp.ILB, Ix: AN.sect.Ix, r: AN.design.perCombo[1].regions.filter(q => q.basis === 'composite').map(q => [q.compL, q.cm.ew.beffFt]) }));
  near(r.d.Icomp, 0.6 * r.ILB + 0.4 * r.Ix, 1e-9, 'I_t'); assert.deepEqual(r.r, [[40, 10], [20, 5]]);
});
await t('16. member mode, H3.3: the self-weight moment is in f_bx: 100 + 1.2(0.050)(20^2)/8 = 103 kip-ft', async () => {
  const r = await run(() => { T.member([T.row({ Mux: 100, Vux: 10 })]); S.member.sw = Object.assign({}, S.member.sw, { on: true }); T.tor({ caseId: 'conc_pp', T: 1 }); }, () => [AN.design.perCombo[0].h33.fbx, AN.sect.Sx]);
  near(r[0], 103 * 12 / r[1], 1e-6, 'f_bx');
});
await t('17. cantilever with a torque at the tip: theta = T/(GJ)(L - a tanh(L/a)), sigma_w = E Wno T a tanh(L/a)/(E Cw)', async () => {
  const r = await run(() => { T.beam([10], 'W12X40', [T.ld('d', 'DL', 0.2)]); S.geom.nodes = [{ t: 'fixed' }, { t: 'free' }]; T.tor({ caseId: 'cant_conc', T: 1 }); }, () => { const t = AN.design.torOpen; return { th: t.thMax, s: Math.abs(t.sigWmax), a: t.a, p: AN.sect, G: GKSI }; });
  const L = 120, Tq = 12, k = Math.tanh(L / r.a); near(r.th, Tq / (r.G * r.p.J) * (L - r.a * k), 1e-6, 'theta'); near(r.s, r.p.Wno * Tq * r.a * k / r.p.Cw, 1e-3, 'sigma_w');
});
await t('18. square HSS: no lateral-torsional buckling (F7.4 User Note): HSS8X8X1/2, 60 ft: phiMn = phiMp', async () => {
  const r = await run(() => { T.beam([60], 'W18X50', [T.ld('d', 'DL', 0.05)]); S.section = { family: 'HSSR', label: 'HSS8X8X1/2', grade: 'A500C_R', builtUp: false, ovr: {} }; S.bracing = { topCont: false, LbTop: 60, LbBot: 60 }; }, () => [AN.design.capTop.phiMn, AN.sect.mat.Fy * AN.sect.Zx]);
  near(r[0], 0.9 * r[1], 1e-9, 'phiMn');
});
await t('19. deflection with a couple: 10 + 40 ft, couple in span 2: span 1 max = M_B L^2/(9 sqrt(3) E I)', async () => {
  const r = await run(() => { T.beam([10, 40], 'W18X50', [{ id: 'm', nm: 'M', type: 'moment', lc: 'DL', si: 1, pos: 7.33, mag: 50, off: false }]); }, () => { const s = AN.svc.find(q => S.svc.find(c => c.id === q.id).f.DL === 1), R = solveFor({ DL: 1 }, AN.sect.Ix).R; return { d: s.perSpan[0].dmax * 12, M: evalVM(10, R, { DL: 1 }).M, I: AN.sect.Ix }; });
  near(Math.abs(r.d), Math.abs(r.M) * 12 * 120 ** 2 / (9 * Math.sqrt(3) * E * r.I), 5e-4, 'span 1');
});
await t('20. F4: a_w = h_c t_w/(b_fc t_fc) without a limit of 10 (F4-12): 30.5 x 1/4 web, 2.5 x 1/4 flanges, a_w = 12', async () => {
  const r = await run(() => { T.beam([10], 'W18X50', [T.ld('d', 'DL', 0.05)]); S.section = { family: 'W', label: 'W18X50', grade: 'A572_50', builtUp: true, plates: true, ovr: { d: 30.5, bf: 2.5, tf: 0.25, tw: 0.25 } }; S.bracing = { topCont: false, LbTop: 2, LbBot: 2 }; }, () => AN.design.capTop.ls.find(l => /Lateral/.test(l.name)).d);
  near(r.rt, 2.5 / Math.sqrt(12 * (1 + 12 / 6)), 1e-9, 'r_t');
});
await t('21. edge beam: tributary width = s/2 + slab edge distance (10/2 + 3 = 8 ft; was 5 ft)', async () => {
  const r = await run(() => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.9)]); T.comp({ sRight: null, edgeRight: 3 }); }, () => AN.constr.trib); near(r, 8, 1e-9, 'trib');
});
await t('22, 25, 26. detailing: lightweight f\u2032c 7 ksi fails (6 ksi, I1.3); 7/8 in studs pass in a solid slab, fail on deck (I8.1, I3.2c); pitch 4d in ribs, 6d otherwise', async () => {
  const su = a => { T.beam([40], 'W18X35', [T.ld('d', 'DL', 0.9)]); T.comp(a); }, g = a => run(su, () => T.checks()['Composite detailing'], a);
  let c = await g({ wc: 110, fc: 7 }); near(c.d, 7 / 6, 1e-9, 'f\u2032c'); c = await g({ wc: 145, fc: 7 }); assert.equal(c.d, null);
  c = await g({ orient: 'none', hr: 0, tSolid: 5, dia: 0.875 }); assert.equal(c.d, null); c = await g({ dia: 0.875 }); near(c.d, 0.875 / 0.75, 1e-9, 'deck');
  c = await g({ pitch: 4 }); assert.equal(c.d, null); c = await g({ pitch: 4, orient: 'para' }); near(c.d, 4.5 / 4, 1e-9, '6d');
});
await t('23. wind in one direction only: REVIEW; gone with 0.9DL - 1.0WL', async () => {
  const su = m => { T.beam([20], 'W18X35', [T.ld('d', 'DL', 0.5), T.ld('w', 'WL', 0.2)]); if (m) S.combos.push({ id: 'cr', name: '0.9DL - 1.0WL', on: true, f: { DL: 0.9, WL: -1 } }); };
  assert.ok(rv(await run(su, chk, false), /Reversal/)); assert.ok(!rv(await run(su, chk, true), /Reversal/));
});
await t('24. the Summary states phiMn without the continuous bracing (W18X35, 30 ft: 39.2 against 249.4 kip-ft)', async () => {
  await run(() => { T.beam([30], 'W18X35', [T.ld('d', 'DL', 0.3)]); S.ui.tab = 'tabSummary'; }, () => 0); await p.waitForTimeout(300);
  const x = await p.evaluate(() => document.getElementById('tabPages').textContent); assert.match(x, /continuously braced/); assert.match(x, /249\.4/); assert.match(x, /39\.2 kip/);
});
await t('28. C_b over the whole unbraced segment: W18X50, 40 ft, 0.14 klf + 13.9 kip at 32.64 ft + 67.4 kip-ft at the end: 0.945 -> 1.058', async () => {
  const r = await run(() => { T.beam([40], 'W18X50', [T.ld('w', 'LL', 0.14), T.pt('P', 'LL', 13.9, 32.64), { id: 'm', nm: 'M', type: 'moment', lc: 'LL', si: 0, pos: 40, mag: -67.4, off: false }]); S.bracing = { topCont: false, LbTop: null, LbBot: null }; S.design.CbMode = 'calc'; S.combos = [{ id: 'c1', name: 'LL', on: true, f: { LL: 1.6 } }]; },
    () => { const g = AN.design.perCombo[0].flexGov; return { d: g.dcr, Cb: g.Cb, M1: g.phiMn / g.Cb, M: g.Mu }; });
  const M = x => { const R = (0.14 * 800 + 13.9 * 7.36 - 67.4) / 40; return 1.6 * Math.abs(R * x - 0.07 * x * x - (x > 32.64 ? 13.9 * (x - 32.64) : 0)); };   // factored, 1.6L
  const mx = Math.max(M(32.64), M(40)), Cb = 12.5 * mx / (2.5 * mx + 3 * M(10) + 4 * M(20) + 3 * M(30)); near(r.Cb, Cb, 1e-3, 'C_b'); near(r.M, mx, 1e-3, 'M'); near(r.d, 1.058, 2e-3, 'D/C');
});
await t('screens and Report: the new cards render; REVIEW in the Summary, the left panel, the strip and the Report; no page errors', async () => {
  await run(() => { T.beam([40, 20], 'W18X35', [T.ld('d', 'DL', 0.3), T.pt('P', 'LL', 20, 8), T.pt('Q', 'LL', 30, 40), T.ld('l', 'LL', 0.4), T.ld('w', 'WL', 0.1)]); T.comp({}, { slabDL: false }); S.composite.postLoads = { l: true }; }, () => 0);
  const see = async (tab, res) => { await p.evaluate(t => { S.ui.tab = t; buildTabs(); }, tab); await p.waitForTimeout(tab === 'tabReport' ? 2500 : 700); const x = await p.evaluate(() => document.getElementById('tabPages').textContent); res.forEach(re => assert.match(x, re, tab + ' ' + re)); };
  await see('tabSummary', [/Items to Review/, /REVIEW/, /Pattern live load/, /Pre-composite shear/]); await see('tabAnalysis', [/Pattern Live Load/, /4\.3\.3/]); await see('tabMx', [/Studs at Concentrated Loads/, /own span/]); await see('tabJ10', [/J10\.5/, /J10\.7/]); await see('tabService', [/C-I3-5/]);
  assert.match(await p.evaluate(() => document.getElementById('sbDash').textContent + '|' + document.getElementById('govStrip').textContent), /REVIEW.*items? to review/);
  await p.evaluate(() => [...document.querySelectorAll('#tabBar button')].find(x => x.textContent.trim() === 'Report').click()); await p.waitForTimeout(3000);
  const x = await p.evaluate(() => document.getElementById('tabPages').textContent); [/REVIEW/, /Pattern Live Load/, /Studs at Concentrated Loads/].forEach(re => assert.match(x, re));
  assert.deepEqual(errs, []);
});
await b.close();
console.log(`steel-beam-review-2026-12: ${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
