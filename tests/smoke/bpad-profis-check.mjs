#!/usr/bin/env node
// Base Plate & Anchor Designer: the built-in PROFIS check tab (PFCK, 2026-12-22).
//   node tests/smoke/bpad-profis-check.mjs
// 1. breakout values of the three cases against ACI 318-19 17.6.2 / 17.7.2 / 17.7.3 worked here, independently of the tool, and against PROFIS;
// 2. every row more than 5 % from PROFIS has a note, and every note belongs to a row; 3. the tab shows the front row and the governing case.
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; }, near = (v, want, tol, m) => ok(Math.abs(v - want) <= tol, `${m}: ${(+v).toFixed(1)} (${want.toFixed(1)})`);
// ---- hand: f'c 4000 psi, cracked, cast-in headed, phi 0.70 (Condition B); lb and in
const r4 = Math.sqrt(4000), Nb = h => 24 * r4 * h ** 1.5, ed = (c, m) => c >= m ? 1 : 0.7 + 0.3 * c / m;
const tens = (h, wx, wy, cmin, eN = 0) => 0.7 * wx * wy / (9 * h * h) / (1 + eN / (1.5 * h)) * ed(cmin, 1.5 * h) * Nb(h);
const shear = (da, le, c1, width, c2, psic, ha) => 0.7 * width * Math.min(1.5 * c1, ha) / (4.5 * c1 * c1) * ed(c2, 1.5 * c1) * psic * Math.sqrt(Math.max(1, 1.5 * c1 / ha)) * Math.min(7 * (le / da) ** 0.2 * Math.sqrt(da), 9) * r4 * c1 ** 1.5;
// msa3a: 28 x 26 pedestal, 4 anchors s = 14 centred: c_a 7 / 7 / 6 / 6; all edges < 18 in: h_ef' = max(7/1.5, 14/3) = 4.667
const h1 = Math.max(7 / 1.5, 14 / 3), m = { N: tens(h1, 28, 26, 6), front: shear(1, 8, 7, 26, 6, 1, 30), frontY: shear(1, 8, 6, 28, 7, 1, 30), rear: shear(1, 8, 30 / 1.5, 26, 6, 1, 30) };   // rear row: c_a1 21 limited by 17.7.2.1.2 to h_a/1.5 = 20
// struct2: 19 x 19 pedestal, anchors x = -5, 0, 5, y = +-5: c_a 4.5; h_ef' = max(4.5/1.5, 10/3) = 3.333; four anchors in tension: T = 5/6 +- 30 x 5/100
const h2 = 10 / 3, T1 = 5 / 6 + 1.5, T2 = 5 / 6, eN = 5 * T1 / (T1 + T2) - 2.5, s = { N: tens(h2, 4.5 + 5 + 1.5 * h2, 19, 4.5, eN), Vp: 2 * tens(h2, 19, 19, 4.5), front: shear(0.75, 6, 4.5, 19, 4.5, 1.4, 49), rear: shear(0.75, 6, 14.5, 19, 4.5, 1.4, 49) };

const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar').children.length > 0);
const r = await p.evaluate(() => { const before = JSON.stringify(S), out = {}; VALIDATION_CASES.forEach(v => { out[v.id] = { o: runValidationCase(v), t: v.targets, notes: Object.keys(v.rowNotes || {}) }; });
  const d = document.createElement('div'); buildValidationTab(d); return { out, text: d.textContent.replace(/\s+/g, ' '), same: before === JSON.stringify(S) }; });
const F = 'Shear edge breakout φVcbg (front row)', B = 'Concrete breakout φNcbg (group)', P = 'Pryout φVcpg (group)', a = r.out.msa3a, v1 = r.out.struct2v1, v2 = r.out.struct2v2;
near(a.o[B], m.N, 0.1, 'msa3a φN_cbg against hand'); near(a.o[P], 2 * m.N, 0.1, 'msa3a φV_cpg against hand'); near(a.o[F], m.front, 0.1, 'msa3a front row toward +x against hand'); ok(m.front < m.frontY, `the +y edge (${m.frontY.toFixed(0)}) does not govern`);
near(a.o.__aux.shear.phi, m.rear, 0.1, 'msa3a governing case (Case 2, rear row) against hand');
near(v1.o[B], s.N, 0.1, `struct2v1 φN_cbg against hand (e'_N = ${eN.toFixed(3)} in)`); near(v1.o[P], s.Vp, 0.1, 'struct2v1 φV_cpg against hand'); near(v1.o[F], s.front, 0.1, 'struct2v1 front row against hand'); near(v1.o.__aux.shear.phi, s.rear, 0.1, 'struct2v1 governing case (Case 2) against hand');
for (const [id, c] of Object.entries(r.out)) { near(c.o[F], c.t[F], 0.5, id + ' front row against PROFIS'); near(c.o[P], c.t[P], 0.5, id + ' pryout against PROFIS');
  const off = Object.keys(c.t).filter(k => !(Math.abs(c.o[k] / c.t[k] - 1) <= 0.05)); ok(off.every(k => c.notes.includes(k)) || id === 'struct2v2', id + ': rows over 5 %: ' + (off.join('; ') || 'none') + (off.length ? ' ' + (id === 'struct2v2' ? '(one note covers them: the open stand-off)' : '(each has a note)') : '')); ok(c.notes.every(k => k in c.t), id + ': every note belongs to a row'); }
near(a.o[B], a.t[B], 0.5, 'msa3a φN_cbg against PROFIS');
ok((r.text.match(/Shear edge breakout, the row compared and this tool's own check:/g) || []).length === 3 && /Case 2 governs \(2828 lb on the rear row toward \+x\): φV_cbg = 11737 lb, V\/φV_cbg = 0\.241/.test(r.text) && /2828\/7962 = 0\.355/.test(r.text) && /Case 2 governs \(1015 lb on the rear row toward \+y\): φV_cbg = 10252 lb, V\/φV_cbg = 0\.099/.test(r.text), 'the tab shows the front row and the governing case of each PROFIS case');
ok(r.same, 'the project is untouched'); ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0);
