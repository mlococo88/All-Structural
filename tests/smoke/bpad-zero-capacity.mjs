#!/usr/bin/env node
// Base Plate & Anchor Designer: a design strength of zero (or less) is an infinite ratio, never 0 or a negative "pass" (BPZC, 2026-12-22).
//   node tests/smoke/bpad-zero-capacity.mjs
// 1. stand-off bending (lever arm) with the rod's axial force below, at and above its steel strength, against hand values; every N < phi N_sa
//    is still the plain ratio; 2. plate tearout with the hole past the plate edge; 3. side-face blowout with an anchor outside the pedestal;
// 4. the combination table, the worked steps and the report say it; 5. the plate FEA combinations; 6. the Light Pole reads the result as failing.
import path from 'path';
import { openPage, REPO, HERE } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, near = (v, want, tol, m) => ok(Math.abs(v - want) <= tol, `${m}: ${v} (hand ${want.toFixed(4)})`);
// ---- hand: 1 in F1554-36 rod: A_se = 0.606 in2, f_uta 58 ksi; root diameter 1 - 1.299038/8; clamped, 2 in gap, 1.5 in plate: l_b = 2 + 0.75
const phiN = 0.75 * 0.606 * 58, ds = 1 - 1.299038 / 8, M0 = 1.2 * Math.PI * ds ** 3 / 32 * 58, lb = 2.75, phiV = N => 0.65 * 2 * M0 * Math.max(0, 1 - N / phiN) / lb;
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar').children.length > 0);
if (!(await p.evaluate(() => !!window.katex))) await p.addScriptTag({ path: path.join(HERE, 'libs', 'katex@0.16.9', 'dist', 'katex.min.js') });
await p.evaluate(() => { window.__run = f => { S = mergeState({}); f(); S = mergeState(JSON.parse(JSON.stringify(S))); refreshAll(); CC = computeAll();
  const row = l => { const c = allChecks().find(c => c.label.startsWith(l)); return c ? { dcr: c.dcr === Infinity ? 'inf' : c.dcr, st: statusOf(c.dcr, c.na), combo: c.combo } : null; }, m = dcrMatrix();
  return { so: row('Stand-off Bending'), to: row('Bolt Bearing'), sfb: row('Side-Face'), int: row('Combined'), brg: row('Concrete Bearing'), fails: allChecks().filter(c => statusOf(c.dcr, c.na) === 'fail').map(c => c.label), mat: m.rows.map(r => r.dcr.so === undefined ? null : r.dcr.so === Infinity ? 'inf' : r.dcr.so) }; };
  window.__so = t => { S.standoff.type = t; S.standoff.z = 2; S.grout.present = t === 'grout'; S.grout.tg = 2; }; window.__one = (P, V) => { S.combos = [{ name: 'U', P, Vx: V, Vy: 0, Mx: 0, My: 0 }]; }; });
const run = f => p.evaluate(f => __run((0, eval)('(' + f + ')')), f.toString());

// ---- 1. stand-off bending
let r = await run(() => __so('clamp')); near(r.so.dcr, 4 / phiV(20), 0.003, 'clamped, e_y = 0, 1.2D+1.6L: N = 120/4 - 240 x 6/144 = 20 kip, V = 4 kip'); ok(r.so.combo === '1.2D+1.6L', 'that combination governs');
r = await run(() => { __so('clamp'); S.plate.exc_y = -0.5; }); ok(120 / 4 + 240 * 6 / 144 + 60 * 6 / 144 > phiN && r.so.dcr === 'inf' && r.so.st === 'fail' && r.int.st === 'fail', `clamped, e_y = -0.5 in: N = 42.5 kip > ${phiN.toFixed(2)}: infinite, fails (before 0.00 in green)`);
ok(r.mat.every(v => v === 'inf'), 'the combination table shows it in every combination (before: left out)');
r = await p.evaluate(() => { const o = __run(() => { __so('clamp'); S.combos = [{ name: 'heavy', P: -120, Vx: 4, Vy: 0, Mx: 0, My: 0 }, { name: 'light', P: -60, Vx: 4, Vy: 0, Mx: 0, My: 0 }]; }); const d = document.createElement('div'); buildDcrMatrix(d); const t = [...d.querySelectorAll('tr')].map(r => [...r.cells].map(c => c.textContent)), k = t[0].indexOf('Stand-off bending'); o.tab = [t[1][k], t[2][k], t[3][k], t[1][t[1].length - 1]]; return o; });
ok(r.so.dcr === 'inf' && r.so.combo === 'heavy' && r.tab.join() === `∞,${(2 / phiV(15)).toFixed(2)},heavy,∞`, 'two combinations, N = 30 and 15 kip: the one with no strength left governs (before: the other one, and the table named it) ' + r.tab);
r = await run(() => { __so('noclamp'); S.plate.exc_y = -0.5; }); ok(r.so.dcr === 'inf' && r.so.st === 'fail', 'the same without clamping');
for (const [t, g] of [['clamp', 'clamped'], ['grout', 'grouted']]) for (const N of [26.30, 26.36, 26.37, 30]) { r = await p.evaluate(([t, N]) => __run(() => { __so(t); __one(4 * N, 4); }), [t, N]);
  const LB = t === 'grout' ? 3.25 : 2.75, h = 0.65 * 2 * M0 * (1 - N / phiN) / LB;   // grouted: n = 0.5, l_b = 2.75 + 0.5
  if (N < phiN) near(r.so.dcr, 2 / h, 1e-3 * r.so.dcr, `${g}, N = ${N.toFixed(2)} kip, just below: finite, V = 4/2 = 2 kip on each rod of the governing row`); else ok(r.so.dcr === 'inf' && r.so.st === 'fail', `${g}, N = ${N.toFixed(2)} kip, just above ${phiN.toFixed(3)}: infinite, fails`); }
r = await run(() => { __so('clamp'); __one(108, 0); }); ok(r.so.dcr === 0 && r.so.st === 'pass', 'N above the strength without shear: 0 (no bending)');
const same = await p.evaluate(() => { let n = 0, bad = 0; for (const t of ['clamp', 'noclamp', 'grout']) for (let i = 0; i < 60; i++) { S = mergeState({}); __so(t); __one(4 * 26.36 * i / 60, 1 + i % 7); CC = computeAll(); const la = standoffLeverArm(CC.combos[0]), ln = levelingNutCheck(CC); n++; if (ln.dcr !== CC.combos[0].Vu_per / la.phiVMs) bad++; } return [n, bad]; });
ok(same[1] === 0, `N from 0 to just below the strength, three stand-off types: ${same[0]} cases, the ratio is exactly V_ua / phi V_s^M`);
const st = await p.evaluate(() => { S = mergeState({}); __so('clamp'); S.plate.exc_y = -0.5; refreshAll(); CC = computeAll(); const s = levelingNutCheck(CC).steps, bad = []; s.forEach(q => q.lines.forEach(l => { try { katex.renderToString(l, { throwOnError: true, strict: false }); } catch (e) { bad.push(l); } })); return { l4: s[3].lines.join(' '), l7: s[6].lines.join(' '), bad }; });
ok(/uses all of the rod's steel strength/.test(st.l4) && /\\infty/.test(st.l7) && !st.bad.length, 'the worked steps give the reason and the infinite ratio, and are typeset');

// ---- 2. tearout: l_c = edge - d_h/2, d_h = 1.8125 in (AISC DG1 Table 2.3, 1 in rod)
const lc = e => e - 1.8125 / 2, to = e => 0.75 * Math.min(1.2 * lc(e) * 1.5 * 58, 2.4 * 1 * 1.5 * 58);
r = await run(() => { S.anchor.edx = S.anchor.edy = 0.95; }); near(r.to.dcr, Math.hypot(15, 6) / 2 / to(0.95), 0.002, 'edge 0.95 in: l_c = 0.044 in, finite as before');
r = await run(() => { S.anchor.edx = S.anchor.edy = 0.9; }); ok(r.to.dcr === 'inf' && r.to.st === 'fail', 'edge 0.90 in: the hole passes the plate edge, infinite (before -1.00, read as a pass)');
r = await run(() => { S.anchor.edx = S.anchor.edy = 0.9; __one(-60, 2); S.conc.Bx = S.conc.By = 40; }); ok(r.fails.join() === 'Bolt Bearing / Tearout (plate)', 'a light load at 0.90 in: tearout is the only failing check (before: the design passed)' + (r.fails.length === 1 ? '' : ': ' + r.fails));
r = await run(() => { S.anchor.edx = S.anchor.edy = 0.9; __one(-60, 0); }); ok(r.to.dcr === 0, 'no shear: 0');

// ---- 3. side-face blowout with the anchor on or outside the pedestal face
r = await run(() => { S.conc.Bx = 11; __one(40, 5); }); ok(r.sfb.dcr === 'inf' && r.sfb.st === 'fail', 'pedestal 11 in, anchors at +-6 in: infinite (before -4.61, read as a pass)');
r = await run(() => {}); ok(r.fails.length === 2 && Math.abs(r.int.dcr - 1.3277) < 1e-4 && Math.abs(r.to.dcr - 0.0516) < 1e-4 && Math.abs(r.brg.dcr - 0.3724) < 1e-4, 'the default project is unchanged (bearing 0.3724 since BPSM, 2026-12-24: peak pressure at the plate corner; 0.3681 before)');

// ---- 5. the plate FEA combinations
const f = await p.evaluate(async () => { S = mergeState({}); __so('clamp'); S.plate.exc_y = -0.5; S.forceModel.fea = { on: true }; refreshAll(); for (let i = 0; i < 600; i++) { await new Promise(r => setTimeout(r, 50)); if (CC.fea && /^(done|na|error)$/.test(CC.fea.code)) break; } CC = computeAll();
  const m = dcrMatrix(), t = CC.combos.map((c, i) => ({ fea: !!c.fea, N: standoffLeverArm(c).Tanc, so: m.rows[i].dcr.so === Infinity ? 'inf' : m.rows[i].dcr.so, h: standoffLeverArm(c) })); const c = allChecks().find(c => c.label.startsWith('Stand-off Bending')); S = mergeState({}); refreshAll();
  return { code: t.some(q => q.fea), t: t.map(q => [q.fea, +q.N.toFixed(2), q.so]), st: statusOf(c.dcr, false) }; });
ok(f.code && f.t.filter(q => q[0]).length === 3 && f.t.every(q => (q[1] >= phiN) === (q[2] === 'inf')) && f.st === 'fail', 'plate FEA on: every combination, rigid and (FEA), is infinite exactly when its own N reaches the strength: ' + f.t.map(q => (q[0] ? 'FEA ' : '') + q[1] + ' ' + (q[2] === 'inf' ? 'inf' : q[2].toFixed(2))).join(', '));
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : '')); await b.close();

// ---- 6. the Light Pole's anchor chip: an infinite ratio is null in the JSON of the result
const q = await openPage(path.join(REPO, 'Light Pole and Sign Post.html')); await q.p.waitForFunction(() => typeof lppAnchorChip === 'function'); await q.p.waitForTimeout(500);
const chip = await q.p.evaluate(() => { const g = lppAnchorPayload().payload, id = g.groups[0].id, mk = (dcr, ok) => { LPP_AGR_FILE = JSON.parse(JSON.stringify({ source: { inputsHash: g.inputsHash }, results: [{ groupId: id, ok, governing: { dcr, mode: 'Stand-off Bending', combo: 'U' } }] })); const c = lppAnchorChip(id); return c.text + ' ' + lppAnchorChipHTML(id); }; return [mk(Infinity, false), mk(0.5, true)]; });
ok(/D\/C ∞/.test(chip[0]) && /#a02818/.test(chip[0]), 'Light Pole: the result reads D/C ∞ in red'); ok(/D\/C 0\.50/.test(chip[1]) && /#1f6b3a/.test(chip[1]), 'Light Pole: a finite ratio as before'); await q.b.close();
console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0);
